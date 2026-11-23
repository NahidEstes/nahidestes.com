import { apiError, apiSuccess, guardAdmin, requireAdminActor } from "@/lib/admin/api";
import { connectDB } from "@/lib/db";
import { escapeSearchRegex } from "@/lib/search-core";
import { MediaAsset } from "@/models/MediaAsset";

export const GET = guardAdmin(async (request: Request) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") || "").trim(); const page = Number(params.get("page") || 1);
  if (q.length > 120 || !Number.isInteger(page) || page < 1 || page > 100) return apiError(400, "INVALID_QUERY", "Use a shorter search or a valid page.");
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Your photo library is temporarily unavailable.");
  const rows = await MediaAsset.find(q ? { name: { $regex: escapeSearchRegex(q), $options: "i" } } : {}).select("name width height bytes").sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 24).limit(25).lean();
  return apiSuccess({ items: rows.slice(0, 24).map((row) => ({ id: String(row._id), url: `/media/${row._id}`, name: row.name, width: row.width, height: row.height, bytes: row.bytes })), hasMore: rows.length > 24 });
});
