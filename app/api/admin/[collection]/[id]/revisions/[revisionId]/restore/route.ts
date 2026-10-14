import { reserveSlugRedirect } from "@/lib/redirects";
import { searchableFields } from "@/lib/search-core";
import { connectDB } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, guardAdmin, getAdminModel, isValidObjectId, publicPath, requireAdminActor } from "@/lib/admin/api";
import { createArticleRevision } from "@/lib/admin/revisions";
import { sanitizeContentPayload, schemaForCollection } from "@/lib/validation";
import { ArticleRevision } from "@/models/ArticleRevision";

async function handlePOST(_: Request, { params }: { params: Promise<{ collection: string; id: string; revisionId: string }> }) {
  const auth = await requireAdminActor();
  if ("response" in auth) return auth.response;
  const { collection, id, revisionId } = await params;
  if (collection !== "posts" && collection !== "places") return apiError(404, "UNSUPPORTED_COLLECTION", "Revision history is available for posts and place stories.");
  if (!isValidObjectId(id) || !isValidObjectId(revisionId)) return apiError(400, "INVALID_ID", "The record or revision ID is malformed.");
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "MongoDB is not configured or unavailable.");

  const model = getAdminModel(collection);
  const [current, revision] = await Promise.all([model.findById(id).lean(), ArticleRevision.findOne({ _id: revisionId, articleId: id, contentCollection: collection }).lean()]);
  if (!current) return apiError(404, "NOT_FOUND", "The requested article does not exist.");
  if (!revision) return apiError(404, "REVISION_NOT_FOUND", "The requested revision does not exist.");
  const parsed = schemaForCollection(collection, true).safeParse(revision.snapshot);
  if (!parsed.success) return apiError(409, "INVALID_REVISION", "This revision cannot be restored because its data is no longer valid.");
  const parsedSnapshot = parsed.data as Record<string, unknown>;
  if (auth.actor.role === "editor" && parsedSnapshot.status && parsedSnapshot.status !== current.status && parsedSnapshot.status !== "draft") return apiError(403, "PUBLISH_FORBIDDEN", "Editors cannot restore a revision that changes the publication status.");

  if (current.deletedAt) return apiError(409, "IN_TRASH", "Restore the article from Trash before restoring a revision.");
  if (auth.actor.role === "editor" && (current.status !== "draft" || parsedSnapshot.status && parsedSnapshot.status !== "draft")) return apiError(403, "PUBLISH_FORBIDDEN", "Editors can only restore active draft revisions.");
  if (typeof parsedSnapshot.slug === "string") {
    if (await model.exists({ slug: parsedSnapshot.slug, _id: { $ne: id } })) return apiError(409, "DUPLICATE_SLUG", "The revision URL is already in use.");
    try { await reserveSlugRedirect(collection, id, String(current.slug), parsedSnapshot.slug, current.status === "published" || Array.isArray(current.publishedSlugs) && current.publishedSlugs.includes(current.slug)); } catch { return apiError(409, "REDIRECT_CONFLICT", "The revision URL conflicts with an existing redirect."); }
  }
  await createArticleRevision(collection, current, auth.actor);
  const snapshot = sanitizeContentPayload(parsedSnapshot);
  delete snapshot.version;
  Object.assign(snapshot, searchableFields({ ...current, ...snapshot }));
  snapshot.publishedSlugs = [...new Set([...(Array.isArray(current.publishedSlugs) ? current.publishedSlugs : []), ...(current.status === "published" ? [current.slug] : []), ...(snapshot.status === "published" ? [snapshot.slug || current.slug] : [])])];
  const restored = await model.findOneAndUpdate({ _id: id, version: current.version, deletedAt: null }, { $set: snapshot, $inc: { version: 1 }, $unset: { publishingRetryAt: "" } }, { returnDocument: "after", runValidators: true }).lean();
  if (!restored) return apiError(404, "NOT_FOUND", "The requested article does not exist.");
  if (restored.slug) revalidatePath(publicPath(collection, String(restored.slug)));
  if (current.slug) revalidatePath(publicPath(collection, String(current.slug)));
  revalidatePath("/"); revalidatePath("/sitemap.xml");
  return apiSuccess(restored);
}
export const POST = guardAdmin(handlePOST);
