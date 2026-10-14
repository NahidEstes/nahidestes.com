export type SavedReference = { type: "posts" | "places"; id?: string; slug?: string } | { type: "legacy"; value: string };
export const bookmarkKey = "nahid-bookmarks";
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function referenceKey(ref: SavedReference) { return ref.type === "legacy" ? `legacy:${ref.value}` : `${ref.type}:${ref.id || ref.slug}`; }
export function parseBookmarks(raw: string | null): { refs: SavedReference[]; invalid: boolean } {
  if (!raw) return { refs: [], invalid: false };
  try {
    const value: unknown = JSON.parse(raw); if (!Array.isArray(value)) return { refs: [], invalid: true };
    const refs: SavedReference[] = []; let invalid = value.length > 100;
    for (const item of value.slice(0, 100)) {
      if (typeof item === "string" && /^(posts|places):[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item) && item.length <= 190) { const [type, slug] = item.split(":"); refs.push({ type: type as "posts" | "places", slug }); }
      else if (typeof item === "string" && item.length <= 180 && slugPattern.test(item)) refs.push({ type: "legacy", value: item });
      else if (item && typeof item === "object" && item.type === "legacy" && typeof item.value === "string" && item.value.length <= 180 && slugPattern.test(item.value)) refs.push({ type: "legacy", value: item.value });
      else if (item && typeof item === "object" && ["posts", "places"].includes(item.type) && ((typeof item.id === "string" && /^[a-f\d]{24}$/i.test(item.id)) || (typeof item.slug === "string" && item.slug.length <= 180 && slugPattern.test(item.slug)))) refs.push({ type: item.type, ...(typeof item.id === "string" && /^[a-f\d]{24}$/i.test(item.id) ? { id: item.id.toLowerCase() } : {}), ...(typeof item.slug === "string" && item.slug.length <= 180 && slugPattern.test(item.slug) ? { slug: item.slug } : {}) });
      else invalid = true;
    }
    return { refs: [...new Map(refs.map((ref) => [referenceKey(ref), ref])).values()], invalid };
  } catch { return { refs: [], invalid: true }; }
}
export function bookmarkSnapshot() { try { return localStorage.getItem(bookmarkKey) || "[]"; } catch { return "unavailable"; } }
export function subscribeBookmarks(listener: () => void) { window.addEventListener("storage", listener); window.addEventListener("nahid-bookmarks", listener); return () => { window.removeEventListener("storage", listener); window.removeEventListener("nahid-bookmarks", listener); }; }
export function writeBookmarks(refs: SavedReference[]) { try { localStorage.setItem(bookmarkKey, JSON.stringify(refs.slice(0, 100))); window.dispatchEvent(new Event("nahid-bookmarks")); return true; } catch { return false; } }
export function matchesBookmark(ref: SavedReference, article: { type: "posts" | "places"; id: string; slug: string }) { return ref.type === "legacy" ? ref.value === article.id || ref.value === article.slug : ref.type === article.type && (ref.id ? ref.id === article.id : ref.slug === article.slug); }
