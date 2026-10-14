import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import type { SearchResult, SearchState, SearchResponse } from "../types/search";
import { searchPaths } from "../types/search";
import type { ContentKind } from "../types/content";
import { normalizeCollectionPhotos } from "./photography-core";
import { isAllowedImageUrl } from "./images";

export const publicSearchFilter = { status: "published", deletedAt: null };
export const searchKinds: ContentKind[] = ["posts", "places", "photography", "projects"];
export const plainText = (value: unknown) => sanitizeHtml(String(value || ""), { allowedTags: [], allowedAttributes: {} }).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
export const escapeSearchRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const filter = z.string().trim().max(180).default("");
const schema = z.object({ q: z.string().max(120).default("").transform((v) => v.replace(/\s+/g, " ").trim()), type: z.enum(["all", "posts", "places", "photography", "projects"]).default("all"), category: filter, tag: filter, location: filter, country: filter, technology: filter, sort: z.enum(["relevance", "newest", "oldest", "curated"]).default("relevance"), page: z.coerce.number().int().min(1).max(50).default(1), limit: z.coerce.number().int().min(1).max(24).default(12) });
export function parseSearchParams(params: URLSearchParams): SearchState {
  const allowed = Object.keys(schema.shape);
  if (allowed.some((key) => params.getAll(key).length > 1)) throw new Error("Duplicate search parameters are not supported.");
  const values = Object.fromEntries([...params.entries()].filter(([key]) => allowed.includes(key) && params.get(key) !== ""));
  const state = schema.parse(values);
  if (state.type !== "photography" && state.type !== "places") { state.location = ""; state.country = ""; }
  if (state.type !== "projects") state.technology = "";
  if (state.sort === "curated" && state.type !== "photography") state.sort = "relevance";
  return state;
}
export function searchHref(state: SearchState, patch: Partial<SearchState> = {}, path = "/search") {
  const next = { ...state, ...patch };
  if (patch.type && patch.type !== state.type) { next.location = ""; next.country = ""; next.technology = ""; }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) if (value !== "" && !(key === "page" && value === 1) && !(key === "limit" && value === 12) && !(key === "type" && path === "/photography")) params.set(key, String(value));
  return `${path}?${params}`;
}
export function searchableFields(item: Record<string, unknown>) {
  return { searchTitle: plainText(item.title).toLowerCase(), searchText: [item.title, item.excerpt, item.description, ...normalizeCollectionPhotos(item).map((p) => p.caption)].map(plainText).filter(Boolean).join(" ").slice(0, 60000) };
}
export function searchTokens(q: string) { return q.match(/[\p{L}\p{N}]+/gu)?.slice(0, 12) || []; }
export function titleRank(title: string, q: string) {
  if (!q) return 0;
  const normalized = plainText(title).toLowerCase(); const tokens = searchTokens(q.toLowerCase());
  if (normalized === q.toLowerCase()) return 4;
  if (tokens.length && tokens.every((token) => normalized.includes(token))) return 3;
  return tokens.some((token) => normalized.includes(token)) ? 2 : 1;
}
export function compareSearchResults(sort: SearchState["sort"]) {
  return (a: SearchResult, b: SearchResult) => (sort === "relevance" ? b.rank - a.rank : sort === "curated" ? a.order - b.order : 0) || (sort === "oldest" ? 1 : -1) * ((Date.parse(a.publishedAt || "") || 0) - (Date.parse(b.publishedAt || "") || 0)) || a.id.localeCompare(b.id) || a.type.localeCompare(b.type);
}
export function toSearchResult(type: ContentKind, item: Record<string, unknown>, q: string): SearchResult {
  const image = String(item.featuredImage || item.coverImage || ""); const date = new Date(String(item.publishedAt || item.createdAt || ""));
  return { id: String(item._id), type, title: plainText(item.title), excerpt: plainText(item.excerpt || item.description).slice(0, 260), url: `${searchPaths[type]}/${encodeURIComponent(String(item.slug))}`, image: isAllowedImageUrl(image) ? image : "", imageAlt: String(item.imageAlt || item.title || ""), category: String(item.category || ""), location: String(item.location || item.country || ""), publishedAt: Number.isFinite(date.getTime()) ? date.toISOString() : null, photoCount: type === "photography" ? Number(item.photoCount ?? normalizeCollectionPhotos(item).length) : undefined, rank: titleRank(String(item.title), q), order: Number(item.order || 0) };
}
export function emptySearchResponse(state: SearchState): SearchResponse { return { results: [], applied: state, pagination: { page: state.page, limit: state.limit, total: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: state.page > 1 }, typeCounts: { posts: 0, places: 0, photography: 0, projects: 0 }, filterOptions: { categories: [], locations: [], countries: [], technologies: [] } }; }
