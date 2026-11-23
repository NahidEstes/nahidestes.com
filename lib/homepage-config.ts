import { z } from "zod";
import { isAllowedImageUrl } from "@/lib/images";
import { safeExternalUrl } from "@/lib/public-settings";
export const homepageSectionKeys = ["work", "photography", "places", "journal", "about"] as const;
export function safeSiteHref(value: string) {
  if (/^#[a-z][a-z0-9-]*$/i.test(value)) return value;
  if (value.startsWith("/") && !value.startsWith("//") && !/[\\\s<>]/.test(value) && !/^\/(admin|api)(\/|$)/.test(value)) { try { const url = new URL(value, "https://site.invalid"); if (url.origin === "https://site.invalid" && !/%(?:2f|5c|0[ad])/i.test(value)) return value; } catch { /* Invalid URL. */ } }
  return safeExternalUrl(value);
}
export const contentReferenceSchema = z.object({ type: z.enum(["posts", "places", "projects", "photography"]), id: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
const sectionSchema = z.object({ visible: z.boolean(), eyebrow: z.string().trim().max(120), title: z.string().trim().max(180), description: z.string().trim().max(1500), references: z.array(contentReferenceSchema).max(20), selectionMode: z.enum(["automatic", "manual"]).optional() }).strict();
const href = z.string().trim().max(500).refine((value) => value === "" || Boolean(safeSiteHref(value)), "Use a safe internal path, section anchor or HTTPS URL.");
export const homepageConfigSchema = z.object({ heroImage: z.string().refine(isAllowedImageUrl, "Choose an uploaded photo or a direct HTTPS image from a supported host."), heroAlt: z.string().trim().min(3, "Describe the cover photo in at least 3 characters.").max(220), eyebrow: z.string().trim().max(120), headline: z.string().trim().min(2, "Enter a main heading.").max(180), description: z.string().trim().max(1000), primaryLabel: z.string().trim().max(100), primaryHref: href, secondaryLabel: z.string().trim().max(100), secondaryHref: href, sections: z.object({ work: sectionSchema, photography: sectionSchema, places: sectionSchema, journal: sectionSchema, about: sectionSchema }).strict() }).strict().superRefine((config, ctx) => {
  const expected = { work: "projects", photography: "photography", places: "places", journal: "posts" };
  for (const [key, type] of Object.entries(expected)) {
    const references = config.sections[key as keyof typeof expected].references;
    if (references.some((ref) => ref.type !== type)) ctx.addIssue({ code: "custom", path: ["sections", key, "references"], message: "Choose content of the matching section type." });
    if (new Set(references.map((ref) => `${ref.type}:${ref.id}`)).size !== references.length) ctx.addIssue({ code: "custom", path: ["sections", key, "references"], message: "Do not select the same item twice." });
    if (config.sections[key as keyof typeof expected].visible && config.sections[key as keyof typeof expected].selectionMode === "manual" && !references.length) ctx.addIssue({ code: "custom", path: ["sections", key, "references"], message: "Choose at least one item or use automatic selection." });
  }
  for (const [label, destination] of [["primaryLabel", "primaryHref"], ["secondaryLabel", "secondaryHref"]] as const) {
    if (Boolean(config[label]) !== Boolean(config[destination])) ctx.addIssue({ code: "custom", path: [config[label] ? destination : label], message: config[label] ? "Choose where this button should go." : "Enter button text, or clear its destination to hide it." });
  }
  if (config.sections.about.references.length) ctx.addIssue({ code: "custom", path: ["sections", "about", "references"], message: "The About section uses site settings, not content references." });
});
export type HomepageConfig = z.infer<typeof homepageConfigSchema>;
const section = (eyebrow: string, title: string, description: string) => ({ visible: true, eyebrow, title, description, references: [] });
export const defaultHomepageConfig: HomepageConfig = {
  heroImage: "https://images.unsplash.com/photo-1533104816931-20fa691ff6ca?auto=format&fit=crop&w=2400&q=90", heroAlt: "Clifftop Mediterranean terrace overlooking the sea", eyebrow: "Welcome to my world", headline: "Developer, Photographer\n& Visual Storyteller", description: "Building digital experiences. Documenting places, food & culture.", primaryLabel: "View My Work", primaryHref: "#work", secondaryLabel: "Explore Journal", secondaryHref: "/journal",
  sections: { work: section("Selected Work", "Digital Projects\nwith Real Purpose", "From restaurant platforms to productivity tools, I build digital experiences that solve real problems and make everyday life better."), photography: section("Photography Journal", "Moments From\nAround the World", "Food, places, architecture and everyday moments that tell a bigger story."), places: section("Places & Culture", "Stories of People,\nPlaces and Traditions", "Exploring cultures, food, history and the little details that make each place unique."), journal: section("Latest Stories", "On the Journal", ""), about: section("About Nahid", "Code. Culture.\nCamera. Creativity.", "") },
};
export function homepageConfig(value: unknown): HomepageConfig { if (!value) return defaultHomepageConfig; const parsed = homepageConfigSchema.safeParse(value); if (!parsed.success) throw new Error("Homepage configuration is invalid. Review site settings."); return parsed.data; }
