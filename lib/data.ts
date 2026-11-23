import type { ContentItem, ContentKind, SiteSettingsData } from "@/types/content";
import { connectDB } from "@/lib/db";
import { samples, defaultSettings } from "@/lib/sample-data";
import { Post } from "@/models/Post";
import { Project } from "@/models/Project";
import { PhotographyGallery } from "@/models/PhotographyGallery";
import { PlaceStory } from "@/models/PlaceStory";
import { SiteSettings } from "@/models/SiteSettings";
import { normalizeCollectionPhotos, optionalCollectionDate } from "@/lib/photography-core";
import type { RelatedArticleReference } from "@/types/content";
import { cache } from "react";
import { DataUnavailableError, demoEnabled, diagnostic } from "@/lib/diagnostics";
import { mergeWorkProjects } from "@/lib/work-projects";

const modelMap = { posts: Post, projects: Project, photography: PhotographyGallery, places: PlaceStory };

export function normalizeContentItem(item: Record<string, unknown>): ContentItem {
  return {
    caseStudy: item.caseStudy && typeof item.caseStudy === "object" ? item.caseStudy as ContentItem["caseStudy"] : undefined, photos: normalizeCollectionPhotos(item), order: Number(item.order || 0), capturedAt: optionalCollectionDate(item.capturedAt), journeyEnd: optionalCollectionDate(item.journeyEnd), relatedArticles: Array.isArray(item.relatedArticles) ? item.relatedArticles.filter((ref) => ref && (ref.type === "posts" || ref.type === "places") && /^[a-f\d]{24}$/i.test(String(ref.id))).map((ref) => ({ type: ref.type, id: String(ref.id) })) as RelatedArticleReference[] : [],
    _id: String(item._id || ""), title: String(item.title || ""), slug: String(item.slug || ""), excerpt: String(item.excerpt || item.description || ""), content: String(item.content || ""), featuredImage: String(item.featuredImage || item.coverImage || ""), imageAlt: String(item.imageAlt || item.title || ""), featuredImageCaption: item.featuredImageCaption ? String(item.featuredImageCaption) : undefined, featuredImageWidth: item.featuredImageWidth ? Number(item.featuredImageWidth) : undefined, featuredImageHeight: item.featuredImageHeight ? Number(item.featuredImageHeight) : undefined, featuredImageDecorative: Boolean(item.featuredImageDecorative), category: String(item.category || (Array.isArray(item.categories) ? item.categories[0] : "")), tags: Array.isArray(item.tags) ? item.tags.map(String) : [], location: item.location ? String(item.location) : undefined, country: item.country ? String(item.country) : undefined, status: (item.status as ContentItem["status"]) || "published", publishedAt: new Date(String(item.publishedAt || item.createdAt || Date.now())).toISOString(), modifiedAt: item.updatedAt ? new Date(String(item.updatedAt)).toISOString() : undefined, isFeatured: Boolean(item.isFeatured), commentsEnabled: item.commentsEnabled !== false, seoTitle: item.seoTitle ? String(item.seoTitle) : undefined, seoDescription: item.seoDescription ? String(item.seoDescription) : undefined, ogImage: item.ogImage ? String(item.ogImage) : undefined, ogImageAlt: item.ogImageAlt ? String(item.ogImageAlt) : undefined, gallery: Array.isArray(item.gallery) ? item.gallery as ContentItem["gallery"] : undefined, sections: Array.isArray(item.sections) ? item.sections as ContentItem["sections"] : undefined, authorName: item.authorName ? String(item.authorName) : undefined, authorTitle: item.authorTitle ? String(item.authorTitle) : undefined, authorBio: item.authorBio ? String(item.authorBio) : undefined, authorImage: item.authorImage ? String(item.authorImage) : undefined, authorImageAlt: item.authorImageAlt ? String(item.authorImageAlt) : undefined, readingTime: item.readingTime ? Number(item.readingTime) : undefined, technologies: Array.isArray(item.technologies) ? item.technologies.map(String) : undefined, projectUrl: item.projectUrl ? String(item.projectUrl) : undefined, repositoryUrl: item.repositoryUrl ? String(item.repositoryUrl) : undefined, year: item.year ? Number(item.year) : undefined, deletedAt: item.deletedAt ? new Date(String(item.deletedAt)).toISOString() : null, version: Number(item.version || 0),
  };
}

export const getWorkProjects = cache(async () => {
  if (!process.env.MONGODB_URI) return mergeWorkProjects([]);
  if (!await connectDB()) throw new DataUnavailableError();
  // Unpublished and trashed records suppress matching repository entries.
  const records = await Project.find({}).lean();
  return mergeWorkProjects(records.map((record) => ({
    ...normalizeContentItem(record as Record<string, unknown>),
    publishedSlugs: Array.isArray(record.publishedSlugs) ? record.publishedSlugs.map(String) : [],
  })));
});

export async function getItems(kind: ContentKind, options: { featured?: boolean; limit?: number; category?: string; tag?: string; query?: string; page?: number } = {}) {
  if (kind === "projects") {
    let result = await getWorkProjects();
    if (options.featured) result = result.filter((item) => item.isFeatured);
    if (options.category) result = result.filter((item) => item.category === options.category);
    if (options.tag) result = result.filter((item) => item.tags.includes(options.tag as string));
    if (options.query) { const q = options.query.toLowerCase(); result = result.filter((item) => `${item.title} ${item.excerpt} ${item.tags.join(" ")} ${(item.technologies || []).join(" ")}`.toLowerCase().includes(q)); }
    const limit = options.limit || 12;
    const offset = ((options.page || 1) - 1) * limit;
    return result.slice(offset, offset + limit);
  }
  try {
    if (!await connectDB()) throw new Error("No database configured");
    const filter: Record<string, unknown> = { status: "published", deletedAt: null };
    if (options.featured) filter.isFeatured = true;
    if (options.category) filter.category = options.category;
    if (options.tag) filter.tags = options.tag;
    if (options.query) filter.$text = { $search: options.query };
    const limit = options.limit || 12;
    const docs = await modelMap[kind].find(filter).sort({ publishedAt: -1, order: 1 }).skip(((options.page || 1) - 1) * limit).limit(limit).lean();
    return docs.map((doc) => normalizeContentItem(doc as Record<string, unknown>));
  } catch {
    if (!demoEnabled()) { diagnostic("CONTENT_READ_FAILED"); throw new DataUnavailableError(); }
    let result = [...samples[kind]];
    if (options.featured) result = result.filter((item) => item.isFeatured);
    if (options.category) result = result.filter((item) => item.category === options.category);
    if (options.tag) result = result.filter((item) => item.tags.includes(options.tag as string));
    if (options.query) { const q = options.query.toLowerCase(); result = result.filter((item) => `${item.title} ${item.excerpt} ${item.tags.join(" ")}`.toLowerCase().includes(q)); }
    const limit = options.limit || 12; const offset = ((options.page || 1) - 1) * limit;
    return result.slice(offset, offset + limit);
  }
}

export async function getItem(kind: ContentKind, slug: string) {
  if (kind === "projects") return (await getWorkProjects()).find((item) => item.slug === slug) || null;
  try {
    if (!await connectDB()) throw new Error("No database configured");
    const doc = await modelMap[kind].findOne({ slug, status: "published", deletedAt: null }).lean();
    return doc ? normalizeContentItem(doc as Record<string, unknown>) : null;
  } catch { if (!demoEnabled()) { diagnostic("CONTENT_READ_FAILED"); throw new DataUnavailableError(); } return samples[kind].find((item) => item.slug === slug) || null; }
}

export const getSettings = cache(async (): Promise<SiteSettingsData> => {
  try {
    if (!await connectDB()) throw new Error("No database configured");
    const doc = await SiteSettings.findOne({ key: "primary" }).lean();
    return doc ? { ...defaultSettings, ...(doc as Partial<SiteSettingsData>), socialLinks: doc.socialLinks || {}, email: doc.email || "" } : { ...defaultSettings, email: "", socialLinks: {} };
  } catch { if (demoEnabled()) return defaultSettings; diagnostic("SETTINGS_READ_FAILED"); throw new DataUnavailableError(); }
});
