import { apiError, apiSuccess, guardAdmin, isValidObjectId, requireAdminActor, toFieldErrors } from "@/lib/admin/api";
import { reserveSlugRedirect } from "@/lib/redirects";
import { connectDB } from "@/lib/db";
import { CuratedPage } from "@/models/CuratedPage";
import { curatedSchema } from "@/lib/curated-core";
import { curatedItems } from "@/lib/curated";
import { revalidatePath } from "next/cache";
type Context = { params: Promise<{ id: string }> };
export const GET = guardAdmin(async (_: Request, { params }: Context) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  const { id } = await params; if (!isValidObjectId(id)) return apiError(400, "INVALID_ID", "Invalid page ID.");
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Curated pages are unavailable.");
  const doc = await CuratedPage.findById(id).lean(); return doc ? apiSuccess(doc) : apiError(404, "NOT_FOUND", "Curated page not found.");
});
export const PATCH = guardAdmin(async (request: Request, { params }: Context) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  const { id } = await params; if (!isValidObjectId(id)) return apiError(400, "INVALID_ID", "Invalid page ID.");
  let body: unknown; try { body = await request.json(); } catch { return apiError(400, "INVALID_JSON", "Invalid request."); }
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Curated pages are unavailable.");
  if (body && typeof body === "object" && "restore" in body && Object.keys(body).length === 1 && body.restore === true) { const doc = await CuratedPage.findOneAndUpdate({ _id: id, deletedAt: { $ne: null } }, { $set: { deletedAt: null, status: "draft" }, $inc: { version: 1 } }, { returnDocument: "after" }).lean(); return doc ? apiSuccess(doc) : apiError(404, "NOT_FOUND", "Trashed page not found."); }
  const parsed = curatedSchema.safeParse(body); if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "Please correct the curated page.", toFieldErrors(parsed.error.issues));
  const existing = await CuratedPage.findOne({ _id: id, deletedAt: null }).lean(); if (!existing) return apiError(404, "NOT_FOUND", "Curated page not found.");
  if (existing.kind !== parsed.data.kind) return apiError(400, "IMMUTABLE_KIND", "A topic cannot be changed into a destination. Create a separate page.");
  if (await CuratedPage.exists({ kind: parsed.data.kind, slug: parsed.data.slug, _id: { $ne: id } })) return apiError(409, "DUPLICATE_SLUG", "This curated URL already exists.");
  if (parsed.data.status === "published" && !(await curatedItems(parsed.data)).total) return apiError(400, "NO_PUBLIC_CONTENT", "Select at least one available published item before publishing.");
  try { await reserveSlugRedirect(parsed.data.kind, id, String(existing.slug), parsed.data.slug, existing.status === "published" || existing.publishedSlugs?.includes(existing.slug)); } catch { return apiError(409, "REDIRECT_CONFLICT", "This slug is reserved by another page’s redirect."); }
  const { version, ...fields } = parsed.data; const publishedSlugs = [...new Set([...(existing.publishedSlugs || []), ...(existing.status === "published" ? [existing.slug] : []), ...(parsed.data.status === "published" ? [parsed.data.slug] : [])])]; const doc = await CuratedPage.findOneAndUpdate({ _id: id, version: version ?? existing.version, deletedAt: null }, { $set: { ...fields, publishedSlugs }, $inc: { version: 1 } }, { returnDocument: "after", runValidators: true }).lean();
  if (!doc) return apiError(409, "EDIT_CONFLICT", "This page changed elsewhere. Reload before saving.");
  revalidatePath(`/${existing.kind}/${existing.slug}`); revalidatePath(`/${doc.kind}/${doc.slug}`); revalidatePath("/sitemap.xml"); return apiSuccess(doc);
});
export const DELETE = guardAdmin(async (_: Request, { params }: Context) => { const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response; const { id } = await params; if (!isValidObjectId(id)) return apiError(400, "INVALID_ID", "Invalid page ID."); if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Curated pages are unavailable."); const doc = await CuratedPage.findOneAndUpdate({ _id: id, deletedAt: null }, { $set: { deletedAt: new Date() }, $inc: { version: 1 } }, { returnDocument: "after" }).lean(); if (!doc) return apiError(404, "NOT_FOUND", "Page not found."); revalidatePath(`/${doc.kind}/${doc.slug}`); revalidatePath("/sitemap.xml"); return apiSuccess({ id }); });
