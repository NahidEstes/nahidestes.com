import { z } from "zod";
import { contentReferenceSchema } from "@/lib/homepage-config";
import { isAllowedImageUrl } from "@/lib/images";
export const curatedReferenceSchema = contentReferenceSchema.refine((ref) => ref.type !== "projects", "Choose Journal, Places & Culture or Photography.");
export const curatedSchema = z.object({ kind: z.enum(["topics", "destinations"]), title: z.string().trim().min(2).max(180), slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), introduction: z.string().trim().max(5000).default(""), coverImage: z.string().trim().refine((url) => !url || isAllowedImageUrl(url), "Use a supported direct HTTPS image URL.").default(""), imageAlt: z.string().trim().max(220).default(""), status: z.enum(["draft", "published"]).default("draft"), references: z.array(curatedReferenceSchema).max(100).default([]), featuredReferences: z.array(curatedReferenceSchema).max(20).default([]), taxonomy: z.object({ tags: z.array(z.string().trim().min(1).max(80)).max(20).default([]), country: z.string().trim().max(120).default(""), location: z.string().trim().max(180).default("") }).strict().default({ tags: [], country: "", location: "" }), version: z.number().int().nonnegative().optional() }).strict().superRefine((value, ctx) => {
  if (value.coverImage && value.imageAlt.length < 3) ctx.addIssue({ code: "custom", path: ["imageAlt"], message: "Describe the cover image." });
  if (value.status === "published" && (value.introduction.length < 80 || (!value.references.length && !value.featuredReferences.length && !value.taxonomy.tags.length && !value.taxonomy.country && !value.taxonomy.location))) ctx.addIssue({ code: "custom", path: ["introduction"], message: "Published curated pages need a meaningful introduction (80+ characters) and selected content or taxonomy." });
});
export type CuratedData = z.infer<typeof curatedSchema> & { _id?: string; updatedAt?: string; deletedAt?: string | null };
export function curatedFilter(data: CuratedData, type: "posts" | "places" | "photography", category = "") {
  const clauses: Record<string, unknown>[] = []; const ids = [...data.references, ...data.featuredReferences].filter((ref) => ref.type === type).map((ref) => ref.id);
  if (ids.length) clauses.push({ _id: { $in: ids } });
  const taxonomy: Record<string, unknown> = {}; if (data.taxonomy.tags.length) taxonomy.tags = { $in: data.taxonomy.tags }; if (data.taxonomy.country) taxonomy.country = data.taxonomy.country; if (data.taxonomy.location) taxonomy.location = data.taxonomy.location;
  if (Object.keys(taxonomy).length) clauses.push(taxonomy);
  return { status: "published", deletedAt: null, ...(category ? { category } : {}), ...(clauses.length ? { $or: clauses } : { _id: { $in: [] } }) };
}
