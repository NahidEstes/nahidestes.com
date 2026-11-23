// Keep this policy aligned with next.config.ts; no wildcard hosts or upload services.
export const imageHosts = ["images.unsplash.com", "images.pexels.com", "res.cloudinary.com", "i.ibb.co"];
const bundledWorkImages = new Set([
  "dune-cover", "dune-home", "dune-hero-detail", "dune-menu", "homely-cover", "homely-shopping",
  "grocery-cover", "grocery-home", "grocery-products", "grocery-bangla", "grocery-lists",
  "steady-cover", "steady-today", "steady-schedule", "steady-progress",
].map((name) => `/images/work/${name}.webp`));
export function isBundledWorkImageUrl(value: string) { return bundledWorkImages.has(value); }
export function isUploadedImageUrl(value: string) { return /^\/media\/[a-f\d]{24}$/.test(value); }
export function isAllowedImageUrl(value: string) {
  if (isBundledWorkImageUrl(value) || isUploadedImageUrl(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && imageHosts.includes(url.hostname)
      && (url.hostname !== "i.ibb.co" || (!url.search && /\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname)));
  } catch { return false; }
}
