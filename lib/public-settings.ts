import type { SiteSettingsData } from "@/types/content";
export function safeExternalUrl(value: unknown) {
  if (typeof value !== "string") return "";
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; } catch { return ""; }
}
export function publicSettings(settings: SiteSettingsData) {
  return { siteTitle: settings.siteTitle, tagline: settings.tagline, email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email) ? settings.email : "", socialLinks: Object.fromEntries(Object.entries(settings.socialLinks || {}).map(([key, value]) => [key, safeExternalUrl(value)])), contactDetails: settings.contactDetails || {} };
}
