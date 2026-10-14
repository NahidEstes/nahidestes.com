// Keep this policy aligned with next.config.ts; no wildcard hosts or upload services.
export const imageHosts = ["images.unsplash.com", "images.pexels.com", "res.cloudinary.com", "i.ibb.co"];
export function isAllowedImageUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && imageHosts.includes(url.hostname)
      && (url.hostname !== "i.ibb.co" || (!url.search && /\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname)));
  } catch { return false; }
}
