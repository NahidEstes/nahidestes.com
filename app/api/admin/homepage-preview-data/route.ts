import { apiSuccess, guardAdmin, requireAdminActor } from "@/lib/admin/api";
import { getItems, getSettings } from "@/lib/data";
import { homepageConfig } from "@/lib/homepage-config";
import { resolvePublicReferences } from "@/lib/content-references";
import { homepagePreviewItem } from "@/lib/homepage-preview-data";

export const GET = guardAdmin(async () => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  const [settings, work, photography, places, journal] = await Promise.all([getSettings(), getItems("projects", { featured: true, limit: 2 }), getItems("photography", { featured: true, limit: 4 }), getItems("places", { featured: true, limit: 3 }), getItems("posts", { limit: 3 })]);
  const config = homepageConfig(settings.homepage);
  const references = Object.values(config.sections).flatMap((section) => section.references);
  const selected = references.length ? (await resolvePublicReferences(references)).map(({ type, item }) => homepagePreviewItem(type, item)) : [];
  return apiSuccess({ siteTitle: settings.siteTitle, biography: settings.biography, profileImage: settings.profileImage, automatic: { work: work.map((item) => homepagePreviewItem("projects", item)), photography: photography.map((item) => homepagePreviewItem("photography", item)), places: places.map((item) => homepagePreviewItem("places", item)), journal: journal.map((item) => homepagePreviewItem("posts", item)) }, selected });
});
