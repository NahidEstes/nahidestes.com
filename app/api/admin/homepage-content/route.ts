import { apiError, apiSuccess, guardAdmin, requireAdminActor } from "@/lib/admin/api";
import { connectDB } from "@/lib/db";
import { contentModels } from "@/lib/content-references";
import { homepagePreviewItem } from "@/lib/homepage-preview-data";
import { escapeSearchRegex } from "@/lib/search-core";
import type { ContentKind } from "@/types/content";

export const GET = guardAdmin(async (request: Request) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  const params = new URL(request.url).searchParams;
  const type = params.get("type") as ContentKind; const q = (params.get("q") || "").trim();
  const ids = (params.get("ids") || "").split(",").filter(Boolean);
  if (!Object.hasOwn(contentModels, type) || q.length > 120 || ids.length > 20 || ids.some((id) => !/^[a-f\d]{24}$/i.test(id))) return apiError(400, "INVALID_QUERY", "Choose a valid content section and search.");
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Published content is temporarily unavailable.");
  const model = contentModels[type];
  const filter = { status: "published", deletedAt: null };
  const fields = "title slug excerpt featuredImage coverImage imageAlt category";
  const [choices, selected] = await Promise.all([
    model.find({ ...filter, ...(q ? { title: { $regex: escapeSearchRegex(q), $options: "i" } } : {}) }).select(fields).sort({ publishedAt: -1, _id: 1 }).limit(12).maxTimeMS(5000).lean(),
    ids.length ? model.find({ ...filter, _id: { $in: ids } }).select(fields).limit(20).maxTimeMS(5000).lean() : [],
  ]);
  const serialize = (row: Record<string, unknown>) => homepagePreviewItem(type, {
    _id: String(row._id), title: String(row.title || ""), slug: String(row.slug || ""),
    excerpt: String(row.excerpt || ""), featuredImage: String(row.featuredImage || row.coverImage || ""),
    imageAlt: String(row.imageAlt || row.title || ""), category: String(row.category || ""),
  });
  return apiSuccess({ choices: choices.map((row) => serialize(row as Record<string, unknown>)), selected: selected.map((row) => serialize(row as Record<string, unknown>)) });
});
