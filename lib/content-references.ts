import { Post } from "@/models/Post";
import { PlaceStory } from "@/models/PlaceStory";
import { Project } from "@/models/Project";
import { PhotographyGallery } from "@/models/PhotographyGallery";
import { connectDB } from "@/lib/db";
import { DataUnavailableError } from "@/lib/diagnostics";
import { normalizeContentItem } from "@/lib/data";
import type { ContentKind } from "@/types/content";
export type ContentReference = { type: ContentKind; id: string };
export const contentModels = { posts: Post, places: PlaceStory, projects: Project, photography: PhotographyGallery };
export const publicBases = { posts: "/journal", places: "/places-culture", projects: "/work", photography: "/photography" };
export const publicFilter = { status: "published", deletedAt: null };
export async function resolvePublicReferences(refs: ContentReference[]) {
  if (refs.length > 100) throw new Error("Too many references");
  if (!await connectDB()) throw new DataUnavailableError();
  const rows = await Promise.all((Object.keys(contentModels) as ContentKind[]).map(async (type) => {
    const ids = refs.filter((ref) => ref.type === type && /^[a-f\d]{24}$/i.test(ref.id)).map((ref) => ref.id);
    if (!ids.length) return [];
    const docs = await contentModels[type].find({ ...publicFilter, _id: { $in: ids } }).limit(100).maxTimeMS(5000).lean();
    return docs.map((doc) => ({ type, item: normalizeContentItem(doc as Record<string, unknown>) }));
  }));
  const indexed = new Map(rows.flat().map((row) => [`${row.type}:${row.item._id}`, row]));
  return refs.flatMap((ref) => { const row = indexed.get(`${ref.type}:${ref.id}`); return row ? [row] : []; });
}
