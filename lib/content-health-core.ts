import { schemaForCollection, validateContentImageFields, projectCreateSchema } from "@/lib/validation";
import { curatedSchema } from "@/lib/curated-core";
import type { ContentKind } from "@/types/content";
import { isAllowedImageUrl } from "@/lib/images";
import { safeExternalUrl } from "@/lib/public-settings";
export type HealthIssue = { severity: "error" | "recommendation"; field: string; code: string; message: string };
export function contentImageFields(doc: Record<string, unknown>) {
  const images: { url: string; alt: string; decorative: boolean; field: string }[] = [];
  function add(image: unknown, field: string) { if (!image || typeof image !== "object") return; const value = image as Record<string, unknown>; if (typeof value.url === "string" && value.url) images.push({ url: value.url, alt: String(value.alt || ""), decorative: value.decorative === true, field }); }
  add({ url: doc.featuredImage || doc.coverImage, alt: doc.imageAlt, decorative: doc.featuredImageDecorative }, "featuredImage");
  for (const prefix of ["authorImage", "ogImage"]) add({ url: doc[prefix], alt: doc[`${prefix}Alt`], decorative: doc[`${prefix}Decorative`] }, prefix);
  for (const key of ["gallery", "images"]) if (Array.isArray(doc[key])) doc[key].forEach((image, index) => add(image, `${key}.${index}`));
  if (Array.isArray(doc.sections)) doc.sections.slice(0, 100).forEach((section, index) => { if (!Array.isArray(section?.blocks)) return; section.blocks.slice(0, 100).forEach((block: Record<string, unknown>, bi: number) => { add(block.image, `sections.${index}.blocks.${bi}.image`); if (Array.isArray(block.images)) block.images.forEach((image, ii) => add(image, `sections.${index}.blocks.${bi}.images.${ii}`)); }); });
  return images;
}
export function structuralIssues(type: string, doc: Record<string, unknown>, now = Date.now()): HealthIssue[] {
  const issues: HealthIssue[] = []; const add = (severity: HealthIssue["severity"], field: string, code: string, message: string) => issues.push({ severity, field, code, message });
  if (!String(doc.title || "").trim()) add("error", "title", "MISSING_TITLE", "Add a title before publishing.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(doc.slug || ""))) add("error", "slug", "INVALID_SLUG", "Set a valid, unique URL slug.");
  if (type !== "curated") {
    if (!doc.featuredImage && !doc.coverImage) add("error", "featuredImage", "MISSING_IMAGE", "Add a featured image.");
    if (String(doc.excerpt || doc.description || "").trim().length < 10) add("error", "excerpt", "MISSING_EXCERPT", "Add a meaningful excerpt.");
    if (!String(doc.category || "").trim()) add("error", "category", "MISSING_CATEGORY", "Choose a category.");
    if (type !== "photography" && !String(doc.content || "").replace(/<[^>]*>/g, " ").trim()) add("error", "content", "MISSING_CONTENT", "Add content before publishing.");
    if (!doc.seoTitle) add("recommendation", "seoTitle", "DEFAULT_SEO_TITLE", "SEO uses the article title. Add a custom title if useful.");
    if (!doc.seoDescription) add("recommendation", "seoDescription", "DEFAULT_SEO_DESCRIPTION", "SEO uses the excerpt. Add a custom description if useful.");
  } else if (doc.status === "published" && String(doc.introduction || "").length < 80) add("error", "introduction", "THIN_CURATED_PAGE", "Add a meaningful introduction (80+ characters).");
  for (const image of contentImageFields(doc)) { if (!isAllowedImageUrl(image.url)) add("error", image.field, "UNSUPPORTED_IMAGE_URL", "Use a supported, direct HTTPS image URL."); if (!image.decorative && image.alt.trim().length < 3) add("error", image.field === "featuredImage" ? "imageAlt" : `${image.field}.alt`, "MISSING_ALT", "Describe the image, or explicitly mark it decorative."); }
  for (const key of ["projectUrl", "repositoryUrl"]) if (doc[key] && !safeExternalUrl(doc[key])) add("error", key, "UNSAFE_LINK", "Use a valid HTTPS URL without credentials.");
  if (doc.status === "scheduled") { const timestamp = Date.parse(String(doc.scheduledAt || "")); if (!Number.isFinite(timestamp)) add("error", "scheduledAt", "MISSING_SCHEDULE", "Choose a valid schedule timestamp."); else if (timestamp <= now) add("error", "scheduledAt", "OVERDUE", "This item is overdue. Review publishing job errors and retry."); }
  if (doc.status === "published" && !Number.isFinite(Date.parse(String(doc.publishedAt || doc.createdAt || ""))) && type !== "curated") add("error", "publishedAt", "MISSING_PUBLICATION_DATE", "Set a publication date.");
  // Validate accepted fields with the same schemas used by the editor. Ignore
  // database-only metadata and normalize legacy cover/description aliases.
  const candidate = { ...doc, featuredImage: doc.featuredImage || doc.coverImage, excerpt: doc.excerpt || doc.description };
  const schema = type === "curated" ? curatedSchema : schemaForCollection(type as ContentKind, false);
  const keys = Object.keys((schema as typeof projectCreateSchema).shape);
  const fields = Object.fromEntries(keys.filter((key) => candidate[key as keyof typeof candidate] !== undefined).map((key) => [key, candidate[key as keyof typeof candidate]]));
  // Mongo stores null for an absent schedule; the editor omits it.
  if (fields.scheduledAt === null) delete fields.scheduledAt;
  const parsed = schema.safeParse(fields);
  if (!parsed.success) for (const issue of parsed.error.issues) { const field = issue.path.join("."); if (!issues.some((existing) => existing.field === field)) add("error", field, "PUBLISH_VALIDATION", issue.message); }
  if (type !== "curated") for (const [field, messages] of Object.entries(validateContentImageFields(candidate))) if (!issues.some((issue) => issue.field === field)) add("error", field, "PUBLISH_VALIDATION", messages[0]);
  return issues;
}
