import type { ContentItem, ContentKind } from "@/types/content";
import type { PreviewItem } from "@/lib/homepage-editor";

export function homepagePreviewItem(type: ContentKind, item: Pick<ContentItem, "_id" | "slug" | "title" | "excerpt" | "featuredImage" | "imageAlt" | "category">): PreviewItem {
  return { id: item._id || `work:${item.slug}`, type, title: item.title, slug: item.slug, excerpt: item.excerpt, image: item.featuredImage, imageAlt: item.imageAlt, category: item.category };
}
