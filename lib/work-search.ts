import type { ContentItem } from "@/types/content";
import type { SearchState } from "@/types/search";
import { compareSearchResults, plainText, searchTokens, toSearchResult } from "@/lib/search-core";

export function searchWorkItems(items: ContentItem[], state: SearchState) {
  const tokens = searchTokens(state.q.toLowerCase());
  return items.filter((item) => {
    if (item.status !== "published" || item.deletedAt) return false;
    if (state.category && item.category !== state.category) return false;
    if (state.tag && !item.tags.includes(state.tag)) return false;
    if (state.technology && !item.technologies?.includes(state.technology)) return false;
    if (state.location && item.location !== state.location) return false;
    if (state.country && item.country !== state.country) return false;
    const text = plainText([item.title, item.excerpt, item.category, ...item.tags, ...(item.technologies || [])].join(" ")).toLowerCase();
    return !state.q || tokens.length > 0 && tokens.every((token) => text.includes(token));
  }).map((item) => toSearchResult("projects", { ...item, _id: item._id || `work:${item.slug}` }, state.q)).sort(compareSearchResults(state.sort));
}
