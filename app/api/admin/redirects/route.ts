import { z } from "zod";
import { apiError, apiSuccess, guardAdmin, requireAdminActor } from "@/lib/admin/api";
import { connectDB } from "@/lib/db";
import { ContentRedirect } from "@/models/ContentRedirect";
import { parseContentPath } from "@/lib/redirect-core";
import { canonicalTarget, targetFromPath } from "@/lib/redirects";
import { revalidatePath } from "next/cache";
const pathSchema = z.string().refine((path) => Boolean(parseContentPath(path)), "Use an existing public content path, not an admin, preview or external URL.");
const writeSchema = z.object({ fromPath: pathSchema, toPath: pathSchema.optional(), enabled: z.boolean().optional() }).strict();
export const GET = guardAdmin(async (request: Request) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response; if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Redirects are unavailable.");
  const params = new URL(request.url).searchParams; const page = Number(params.get("page") || 1); const q = (params.get("q") || "").trim(); if (!Number.isInteger(page) || page < 1 || page > 100 || q.length > 120) return apiError(400, "INVALID_QUERY", "Invalid redirect filters.");
  const filter = q ? { _id: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } } : {};
  const [docs, total] = await Promise.all([ContentRedirect.find(filter).sort({ updatedAt: -1, _id: 1 }).skip((page - 1) * 20).limit(20).lean(), ContentRedirect.countDocuments(filter)]);
  const items = await Promise.all(docs.map(async (doc) => ({ ...doc, destination: await canonicalTarget(doc.targetType, doc.targetId) })));
  return apiSuccess({ items, total, page, totalPages: Math.max(1, Math.ceil(total / 20)) });
});
async function write(request: Request, update: boolean) {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  let body: unknown; try { body = await request.json(); } catch { return apiError(400, "INVALID_JSON", "Invalid request."); }
  const parsed = writeSchema.safeParse(body); if (!parsed.success) return apiError(400, "INVALID_PATH", parsed.error.issues[0]?.message || "Invalid redirect.");
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Redirects are unavailable.");
  const { fromPath, toPath, enabled } = parsed.data; const existing = await ContentRedirect.findById(fromPath).lean();
  if (toPath === fromPath) return apiError(400, "REDIRECT_LOOP", "Source and destination paths must be different.");
  if (update && !existing) return apiError(404, "NOT_FOUND", "Redirect not found."); if (!update && existing) return apiError(409, "DUPLICATE_PATH", "This source path already has a redirect.");
  if (update && enabled === false && !toPath) { await ContentRedirect.updateOne({ _id: fromPath }, { $set: { enabled: false } }); revalidatePath(fromPath); return apiSuccess({ fromPath, enabled: false }); }
  const target = toPath ? await targetFromPath(toPath) : existing ? { targetType: existing.targetType, targetId: existing.targetId, toPath: await canonicalTarget(existing.targetType, existing.targetId) } : null;
  if (!target?.toPath) return apiError(400, "INVALID_DESTINATION", "The destination must be a published, non-trashed content page.");
  if (target.toPath === fromPath) return apiError(400, "REDIRECT_LOOP", "A redirect cannot point back to itself, including through another old URL.");
  const activeSource = await targetFromPath(fromPath); if (activeSource?.toPath === fromPath) return apiError(409, "ACTIVE_SOURCE", "An active public URL cannot be replaced by a redirect.");
  if (update) await ContentRedirect.updateOne({ _id: fromPath }, { $set: { ...target, enabled: enabled ?? true, automatic: false } });
  else { try { await ContentRedirect.create({ _id: fromPath, ...target, enabled: enabled ?? true, automatic: false }); } catch { return apiError(409, "DUPLICATE_PATH", "This source path already has a redirect."); } }
  revalidatePath(fromPath); return apiSuccess({ fromPath, ...target, enabled: enabled ?? true });
}
export const POST = guardAdmin((request: Request) => write(request, false));
export const PATCH = guardAdmin((request: Request) => write(request, true));
export const DELETE = guardAdmin(async (request: Request) => { const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response; let body: unknown; try { body = await request.json(); } catch { return apiError(400, "INVALID_JSON", "Invalid request."); } const parsed = z.object({ fromPath: pathSchema }).strict().safeParse(body); if (!parsed.success) return apiError(400, "INVALID_PATH", "Invalid source path."); if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Redirects are unavailable."); await ContentRedirect.deleteOne({ _id: parsed.data.fromPath }); revalidatePath(parsed.data.fromPath); return apiSuccess({ deleted: true }); });
