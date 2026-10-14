import type { ArticleImage, CollectionPhoto } from "../types/content";

export function optionalCollectionDate(value: unknown) {
  if (!value) return undefined;
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : undefined;
}
const dimension = (value: unknown) => Number.isInteger(Number(value)) && Number(value) > 0 && Number(value) <= 10000 ? Number(value) : undefined;

function legacyId(url: string, index: number) {
  let hash = 2166136261;
  for (let i = 0; i < url.length; i++) hash = Math.imul(hash ^ url.charCodeAt(i), 16777619);
  return `legacy-${(hash >>> 0).toString(16)}-${index}`;
}
export function normalizeCollectionPhotos(item: Record<string, unknown>): CollectionPhoto[] {
  const gallery = Array.isArray(item.gallery) ? item.gallery : [];
  const legacy = item.photoSchemaVersion === 1 ? [] : Array.isArray(item.images) ? item.images : [];
  const merged: Record<string, unknown>[] = gallery.filter((photo) => photo && typeof photo === "object").map((photo) => ({ ...photo }));
  for (const photo of legacy) {
    if (!photo || typeof photo !== "object") continue;
    const same = merged.findIndex((entry) => entry.url === photo.url);
    if (same < 0) merged.push({ ...photo });
    else merged[same] = { ...photo, ...merged[same] };
  }
  const seen = new Set<string>();
  return merged.map((photo, index) => {
    const url = String(photo.url || "");
    let id = String(photo.id || photo._id || legacyId(url, index));
    if (seen.has(id)) id = legacyId(url, index);
    seen.add(id);
    return { id, url, alt: String(photo.alt || ""), caption: photo.caption ? String(photo.caption) : undefined, width: dimension(photo.width), height: dimension(photo.height), decorative: Boolean(photo.decorative), location: photo.location ? String(photo.location) : undefined, capturedAt: optionalCollectionDate(photo.capturedAt), credit: photo.credit ? String(photo.credit) : undefined, source: photo.source && /^https:\/\//i.test(String(photo.source)) ? String(photo.source) : undefined, order: Number.isFinite(Number(photo.order)) ? Number(photo.order) : index };
  }).sort((a, b) => a.order - b.order).map((photo) => Object.fromEntries(Object.entries(photo).filter(([, value]) => value !== undefined)) as unknown as CollectionPhoto);
}
export function photoAsCover(photo: ArticleImage) {
  return { featuredImage: photo.url, coverImage: photo.url, imageAlt: photo.alt, featuredImageCaption: photo.caption || "", featuredImageWidth: photo.width, featuredImageHeight: photo.height, featuredImageDecorative: Boolean(photo.decorative) };
}
