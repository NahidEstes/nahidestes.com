import { apiError } from "@/lib/admin/api";
import { resolvePublicReferences } from "@/lib/content-references";
import { isUploadedImageUrl } from "@/lib/images";
import { MediaAsset } from "@/models/MediaAsset";
import { sectionSelection } from "@/lib/homepage-editor";
import type { HomepageConfig } from "@/lib/homepage-config";

export async function checkHomepageAssets(config: HomepageConfig) {
  const errors: Record<string, string[]> = {};
  if (isUploadedImageUrl(config.heroImage) && !await MediaAsset.exists({ _id: config.heroImage.slice(7) })) errors.heroImage = ["This photo is no longer available. Choose another cover photo."];
  const sections = Object.entries(config.sections).filter(([, section]) => section.visible && sectionSelection(section) === "manual");
  const references = sections.flatMap(([, section]) => section.references);
  if (references.length) {
    const available = new Set((await resolvePublicReferences(references)).map(({ type, item }) => `${type}:${item._id}`));
    for (const [key, section] of sections) if (section.references.some((ref) => !available.has(`${ref.type}:${ref.id}`))) errors[`sections.${key}.references`] = ["A selected item is no longer published. Remove it or choose another item."];
  }
  return Object.keys(errors).length ? apiError(400, "UNAVAILABLE_CONTENT", "Review the highlighted photo or content selection.", errors) : null;
}
