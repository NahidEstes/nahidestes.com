import { apiError, apiSuccess, guardAdmin, requireAdminActor, toFieldErrors } from "@/lib/admin/api";
import { connectDB } from "@/lib/db";
import { CuratedPage } from "@/models/CuratedPage";
import { curatedSchema } from "@/lib/curated-core";
import { curatedItems } from "@/lib/curated";
import { assertUnreservedPath } from "@/lib/redirects";
import { revalidatePath } from "next/cache";
export const GET = guardAdmin(async (request: Request) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Curated pages are unavailable.");
  const params = new URL(request.url).searchParams; const kind = params.get("kind"); const q = (params.get("q") || "").trim(); const page = Number(params.get("page") || 1); const status = params.get("status") || "all";
  if (!Number.isInteger(page) || page < 1 || page > 100 || q.length > 120 || (kind && !["topics", "destinations"].includes(kind)) || !["all", "draft", "published", "trash"].includes(status)) return apiError(400, "INVALID_QUERY", "Invalid curated-page filters.");
  const filter = { ...(kind ? { kind } : {}), ...(status === "trash" ? { deletedAt: { $ne: null } } : { deletedAt: null, ...(status === "all" ? {} : { status }) }), ...(q ? { title: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } } : {}) };
  const [items, total] = await Promise.all([CuratedPage.find(filter).sort({ updatedAt: -1, _id: 1 }).skip((page - 1) * 20).limit(20).maxTimeMS(5000).lean(), CuratedPage.countDocuments(filter).maxTimeMS(5000)]);
  return apiSuccess({ items, page, total, totalPages: Math.max(1, Math.ceil(total / 20)) });
});
export const POST = guardAdmin(async (request: Request) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  let body: unknown; try { body = await request.json(); } catch { return apiError(400, "INVALID_JSON", "Invalid request."); }
  const parsed = curatedSchema.safeParse(body); if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "Please correct the curated page.", toFieldErrors(parsed.error.issues));
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Curated pages are unavailable.");
  if (await CuratedPage.exists({ kind: parsed.data.kind, slug: parsed.data.slug })) return apiError(409, "DUPLICATE_SLUG", "This curated URL already exists.");
  if (parsed.data.status === "published" && !(await curatedItems(parsed.data)).total) return apiError(400, "NO_PUBLIC_CONTENT", "Select at least one available published item before publishing this page.");
  try { await assertUnreservedPath(parsed.data.kind, parsed.data.slug); } catch { return apiError(409, "REDIRECT_CONFLICT", "This URL is reserved by an existing permanent redirect."); }
  const doc = await CuratedPage.create({ ...parsed.data, version: 1, publishedSlugs: parsed.data.status === "published" ? [parsed.data.slug] : [] }); revalidatePath(`/${doc.kind}/${doc.slug}`); revalidatePath("/sitemap.xml"); return apiSuccess(doc.toObject(), 201);
});
