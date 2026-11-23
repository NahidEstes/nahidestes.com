import type { PipelineStage } from "mongoose";
import { connectDB } from "@/lib/db";
import { Post } from "@/models/Post";
import { PlaceStory } from "@/models/PlaceStory";
import { Project } from "@/models/Project";
import { PhotographyGallery } from "@/models/PhotographyGallery";
import { compareSearchResults, emptySearchResponse, escapeSearchRegex, publicSearchFilter, searchKinds, searchTokens, toSearchResult } from "@/lib/search-core";
import type { SearchState, SearchResponse } from "@/types/search";
import type { ContentKind } from "@/types/content";
import { getWorkProjects } from "@/lib/data";
import { searchWorkItems } from "@/lib/work-search";

const models = { posts: Post, places: PlaceStory, projects: Project, photography: PhotographyGallery };
const timeout = 5000;
export class SearchUnavailableError extends Error { constructor() { super("Search is temporarily unavailable. Please try again shortly."); } }
export function buildSearchPipeline(state: SearchState, collectionName: string, take: number): PipelineStage[] {
  const filter: Record<string, unknown> = { ...publicSearchFilter };
  if (state.category) filter.category = state.category;
  if (state.tag) filter.tags = state.tag;
  if (state.location) filter.location = state.location;
  if (state.country) filter.country = state.country;
  if (state.technology) filter.technologies = state.technology;
  const tokens = searchTokens(state.q.toLowerCase());
  const pipeline: PipelineStage[] = [{ $match: { ...filter, ...(state.q ? { $text: { $search: tokens.map((term) => `"${term}"`).join(" ") || '"__empty_query__"', $language: "none" } } : {}) } }];
  if (state.q) {
    // $text must be first, not nested in an aggregation $or. The second
    // indexed branch supports partially typed titles without a collection scan.
    pipeline.push({ $unionWith: { coll: collectionName, pipeline: [{ $match: { ...filter, searchTitle: { $regex: `^${escapeSearchRegex(state.q.toLowerCase())}` } } }] } }, { $group: { _id: "$_id", document: { $first: "$$ROOT" } } }, { $replaceRoot: { newRoot: "$document" } });
  }
  const title = { $ifNull: ["$searchTitle", { $toLower: { $ifNull: ["$title", ""] } }] };
  const matches = tokens.map((term) => ({ $regexMatch: { input: title, regex: escapeSearchRegex(term) } }));
  pipeline.push({ $set: { rank: state.q ? { $switch: { branches: [{ case: { $eq: [title, state.q.toLowerCase()] }, then: 4 }, { case: matches.length ? { $and: matches } : false, then: 3 }, { case: matches.length ? { $or: matches } : false, then: 2 }], default: 1 } } : 0, sortDate: { $ifNull: ["$publishedAt", "$createdAt"] }, sortOrder: { $ifNull: ["$order", 0] } } });
  const sort: Record<string, 1 | -1> = state.sort === "relevance" ? { rank: -1, sortDate: -1, _id: 1 } : state.sort === "curated" ? { sortOrder: 1, sortDate: -1, _id: 1 } : { sortDate: state.sort === "oldest" ? 1 : -1, _id: 1 };
  const galleryUrls = { $map: { input: { $ifNull: ["$gallery", []] }, as: "photo", in: "$$photo.url" } };
  const legacyUrls = { $map: { input: { $ifNull: ["$images", []] }, as: "photo", in: "$$photo.url" } };
  pipeline.push({ $facet: { rows: [{ $sort: sort }, { $limit: take }, { $project: { title: 1, slug: 1, excerpt: 1, description: 1, featuredImage: 1, coverImage: 1, imageAlt: 1, category: 1, location: 1, country: 1, publishedAt: 1, createdAt: 1, order: 1, rank: 1, photoCount: { $add: [{ $size: { $ifNull: ["$gallery", []] } }, { $cond: [{ $eq: ["$photoSchemaVersion", 1] }, 0, { $size: { $setDifference: [legacyUrls, galleryUrls] } }] }] } } }], count: [{ $count: "total" }] } });
  return pipeline;
}
export async function searchPublicContent(state: SearchState): Promise<SearchResponse> {
  if (!await connectDB()) throw new SearchUnavailableError();
  try {
    const response = emptySearchResponse(state);
    const take = state.page * state.limit;
    const groups = await Promise.all(searchKinds.map(async (kind) => {
      const model = models[kind]; const selected = state.type === "all" || state.type === kind;
      if (kind === "projects") {
        const matches = searchWorkItems(await getWorkProjects(), state);
        return { kind, total: matches.length, rows: selected ? matches.slice(0, take) : [] };
      }
      const [group] = await model.aggregate<{ rows: Record<string, unknown>[]; count: { total: number }[] }>(buildSearchPipeline(state, model.collection.name, selected ? take : 1)).option({ maxTimeMS: timeout });
      return { kind, total: group?.count[0]?.total || 0, rows: selected ? (group?.rows || []).map((doc) => ({ ...toSearchResult(kind, doc, state.q), rank: Number(doc.rank || 0) })) : [] };
    }));
    for (const group of groups) response.typeCounts[group.kind] = group.total;
    const total = groups.filter((g) => state.type === "all" || g.kind === state.type).reduce((sum, group) => sum + group.total, 0);
    // Each source returns a bounded prefix (max 1200 small projections). Any row
    // below it cannot enter the combined prefix. Never compare raw textScore.
    response.results = groups.flatMap((group) => group.rows).sort(compareSearchResults(state.sort)).slice((state.page - 1) * state.limit, take);
    response.pagination = { page: state.page, limit: state.limit, total, totalPages: Math.ceil(total / state.limit), hasNextPage: take < total && state.page < 50, hasPreviousPage: state.page > 1 };
    response.filterOptions = await publicFilterOptions(state.type === "all" ? searchKinds : [state.type]);
    return response;
  } catch { throw new SearchUnavailableError(); }
}
async function publicFilterOptions(kinds: ContentKind[]) {
  const options = { categories: [] as string[], locations: [] as string[], countries: [] as string[], technologies: [] as string[] };
  const fields = { categories: "category", locations: "location", countries: "country", technologies: "technologies" };
  await Promise.all(kinds.map(async (kind) => {
    if (kind === "projects") {
      for (const item of await getWorkProjects()) {
        if (item.category) options.categories.push(item.category);
        if (item.location) options.locations.push(item.location);
        if (item.country) options.countries.push(item.country);
        options.technologies.push(...(item.technologies || []));
      }
      return;
    }
    const facets: PipelineStage.Facet["$facet"] = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, [...(field === "technologies" ? [{ $unwind: "$technologies" }] : []), { $match: { [field]: { $type: "string", $ne: "" } } }, { $group: { _id: `$${field}` } }, { $sort: { _id: 1 as const } }, { $limit: 100 }]]));
    const [group] = await models[kind].aggregate([{ $match: publicSearchFilter }, { $facet: facets }]).option({ maxTimeMS: timeout });
    for (const key of Object.keys(options) as Array<keyof typeof options>) options[key].push(...(group?.[key] || []).map((entry: { _id: string }) => entry._id));
  }));
  for (const key of Object.keys(options) as Array<keyof typeof options>) options[key] = [...new Set(options[key])].sort().slice(0, 100);
  return options;
}
