import { cache } from "react";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { normalizeContentItem } from "@/lib/data";
import { PhotographyGallery } from "@/models/PhotographyGallery";
import { Post } from "@/models/Post";
import { PlaceStory } from "@/models/PlaceStory";
import { publicSearchFilter, toSearchResult } from "@/lib/search-core";
import type { RelatedArticleReference } from "@/types/content";
export const getPublicCollection = cache(async (slug: string) => {
  if (!await connectDB()) throw new Error("Photography is temporarily unavailable.");
  const doc = await PhotographyGallery.findOne({ slug, ...publicSearchFilter }).maxTimeMS(5000).lean();
  return doc ? normalizeContentItem(doc as Record<string, unknown>) : null;
});
export async function getPhotographySitemapEntries() {
  if (!await connectDB()) return [];
  try { return await PhotographyGallery.find(publicSearchFilter).select("slug publishedAt updatedAt").sort({ _id: 1 }).limit(50000).maxTimeMS(5000).lean(); } catch { return []; }
}
export async function relatedCollectionContent(id: string | undefined, category: string, refs: RelatedArticleReference[] = []) {
  if (!await connectDB()) return { articles: [], collections: [] };
  const refsFor = (type: "posts" | "places") => refs.filter((ref) => ref.type === type && /^[a-f\d]{24}$/i.test(ref.id)).slice(0, 20).map((ref) => new Types.ObjectId(ref.id));
  const fields = "title slug excerpt featuredImage imageAlt category publishedAt createdAt";
  const [posts, places, collections] = await Promise.all([
    Post.find({ ...publicSearchFilter, _id: { $in: refsFor("posts") } }).select(fields).maxTimeMS(5000).lean(),
    PlaceStory.find({ ...publicSearchFilter, _id: { $in: refsFor("places") } }).select(fields).maxTimeMS(5000).lean(),
    PhotographyGallery.find({ ...publicSearchFilter, ...(id && /^[a-f\d]{24}$/i.test(id) ? { _id: { $ne: id } } : {}), ...(category ? { category } : {}) }).select(`${fields} coverImage description location`).sort({ order: 1, publishedAt: -1, _id: 1 }).limit(3).maxTimeMS(5000).lean(),
  ]);
  const articles = [...posts.map((doc) => toSearchResult("posts", doc, "")), ...places.map((doc) => toSearchResult("places", doc, ""))];
  return { articles: refs.flatMap((ref) => articles.filter((article) => article.id === ref.id && article.type === ref.type)), collections: collections.map((doc) => toSearchResult("photography", doc, "")) };
}
