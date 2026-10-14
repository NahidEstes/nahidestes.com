import type { ContentKind } from "./content";
export type SearchType = "all" | ContentKind;
export type SearchSort = "relevance" | "newest" | "oldest" | "curated";
export interface SearchState { q: string; type: SearchType; category: string; tag: string; location: string; country: string; technology: string; sort: SearchSort; page: number; limit: number }
export interface SearchResult { id: string; type: ContentKind; title: string; excerpt: string; url: string; image: string; imageAlt: string; category: string; location: string; publishedAt: string | null; photoCount?: number; rank: number; order: number }
export interface SearchResponse { results: SearchResult[]; applied: SearchState; pagination: { page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean }; typeCounts: Record<ContentKind, number>; filterOptions: { categories: string[]; locations: string[]; countries: string[]; technologies: string[] } }
export const searchLabels: Record<SearchType, string> = { all: "All", posts: "Articles", places: "Places & Culture", photography: "Photography", projects: "Projects" };
export const searchPaths: Record<ContentKind, string> = { posts: "/journal", places: "/places-culture", photography: "/photography", projects: "/work" };
