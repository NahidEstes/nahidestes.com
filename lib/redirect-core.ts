export const redirectBases = { posts: "/journal", places: "/places-culture", projects: "/work", photography: "/photography", topics: "/topics", destinations: "/destinations" } as const;
export type RedirectType = keyof typeof redirectBases;
export function parseContentPath(value: unknown): { type: RedirectType; slug: string; path: string } | null {
  if (typeof value !== "string" || value.length > 240) return null;
  for (const [type, base] of Object.entries(redirectBases)) { if (!value.startsWith(`${base}/`)) continue; const slug = value.slice(base.length + 1); if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 2 && slug.length <= 180) return { type: type as RedirectType, slug, path: value }; }
  return null;
}
