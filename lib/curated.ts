import { cache } from "react";
import { CuratedPage } from "@/models/CuratedPage";
import { connectDB } from "@/lib/db";
import { curatedFilter, curatedSchema, type CuratedData } from "@/lib/curated-core";
import { contentModels } from "@/lib/content-references";
import { normalizeContentItem } from "@/lib/data";
import { DataUnavailableError } from "@/lib/diagnostics";
export const getCuratedPage = cache(async (kind: "topics" | "destinations", slug: string): Promise<CuratedData | null> => {
  if (!await connectDB()) throw new DataUnavailableError();
  const doc = await CuratedPage.findOne({ kind, slug, status: "published", deletedAt: null }).lean(); if (!doc) return null;
  const fields = Object.fromEntries(Object.keys(curatedSchema.shape).filter((key) => doc[key] !== undefined).map((key) => [key, doc[key]]));
  const parsed = curatedSchema.safeParse(fields); return parsed.success ? { ...parsed.data, _id: String(doc._id), updatedAt: new Date(doc.updatedAt).toISOString() } : null;
});
export async function curatedItems(data: CuratedData, { page = 1, type = "all", category = "", sort = "curated" }: { page?: number; type?: string; category?: string; sort?: string } = {}) {
  if (!await connectDB()) throw new DataUnavailableError();
  const limit = 12; const take = page * limit; const featuredKeys = data.featuredReferences.map((ref) => `${ref.type}:${ref.id}`);
  const groups = await Promise.all((["posts", "places", "photography"] as const).map(async (kind) => {
    const filter = curatedFilter(data, kind, category); const model = contentModels[kind];
    const total = await model.countDocuments(filter).maxTimeMS(5000);
    if (type !== "all" && type !== kind) return { kind, total, rows: [] };
    const featuredIds = sort === "curated" ? data.featuredReferences.filter((ref) => ref.type === kind).map((ref) => ref.id) : [];
    const [docs, featured] = await Promise.all([model.find({ ...filter, ...(featuredIds.length ? { $and: [{ _id: { $nin: featuredIds } }] } : {}) }).select("title slug excerpt description featuredImage coverImage imageAlt category tags publishedAt createdAt country location").sort({ publishedAt: sort === "oldest" ? 1 : -1, _id: 1 }).limit(take).maxTimeMS(5000).lean(), featuredIds.length ? model.find({ ...filter, $and: [{ _id: { $in: featuredIds } }] }).select("title slug excerpt description featuredImage coverImage imageAlt category tags publishedAt createdAt").limit(20).maxTimeMS(5000).lean() : []]);
    return { kind, total, rows: [...docs, ...featured].map((doc) => ({ type: kind, item: normalizeContentItem(doc as Record<string, unknown>) })) };
  }));
  const counts = Object.fromEntries(groups.map((group) => [group.kind, group.total])); const total = groups.filter((group) => type === "all" || group.kind === type).reduce((sum, group) => sum + group.total, 0);
  const rows = groups.flatMap((group) => group.rows).sort((a, b) => {
    if (sort === "curated") { const ai = featuredKeys.indexOf(`${a.type}:${a.item._id}`); const bi = featuredKeys.indexOf(`${b.type}:${b.item._id}`); if (ai >= 0 || bi >= 0) return (ai >= 0 ? ai : 100) - (bi >= 0 ? bi : 100); }
    return (Date.parse(a.item.publishedAt) - Date.parse(b.item.publishedAt)) * (sort === "oldest" ? 1 : -1) || String(a.item._id).localeCompare(String(b.item._id));
  }).slice((page - 1) * limit, take);
  return { rows, total, counts, page, totalPages: Math.ceil(total / limit) };
}
