import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/layout/public-shell";
import { ImageLightboxProvider, LightboxImage } from "@/components/ui/image-lightbox";
import { SearchResultCard } from "@/components/search/search-result-card";
import { EditorialCollection } from "./editorial-collection";
import { getNextPublicCollection, getPublicCollection, relatedCollectionContent } from "@/lib/photography";
import { sanitizeRichText } from "@/lib/validation";
import { isAllowedImageUrl } from "@/lib/images";
import type { ContentItem } from "@/types/content";
import type { SearchResult } from "@/types/search";

const editorialPilotSlug = "lalbagh-fort-in-four-frames";

function RelatedStories({ title, items }: { title: string; items: SearchResult[] }) {
  if (!items.length) return null;
  return (
    <section className="editorial-section">
      <div className="container">
        <h2 className="display section-title">{title}</h2>
        <div className="archive-grid">
          {items.map((result) => <SearchResultCard key={`${result.type}:${result.id}`} result={result}/>)}
        </div>
      </div>
    </section>
  );
}

export async function CollectionDetail({ slug, previewItem }: { slug: string; previewItem?: ContentItem }) {
  const item = previewItem || await getPublicCollection(slug); if (!item) notFound();
  const photos = (item.photos || []).filter((photo) => isAllowedImageUrl(photo.url));
  const editorialPilot = item.slug === editorialPilotSlug;
  const [next, related] = await Promise.all([
    editorialPilot ? getNextPublicCollection(item).catch(() => null) : null,
    !editorialPilot || item.relatedArticles?.length ? relatedCollectionContent(item._id, item.category, item.relatedArticles) : null,
  ]);
  const url = `https://nahidestes.com/photography/${encodeURIComponent(item.slug)}`;
  const schemas = [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: "https://nahidestes.com" }, { "@type": "ListItem", position: 2, name: "Photography", item: "https://nahidestes.com/photography" }, { "@type": "ListItem", position: 3, name: item.title, item: url }] }, { "@context": "https://schema.org", "@type": "ImageGallery", name: item.title, description: item.excerpt, url, image: item.featuredImage, associatedMedia: photos.map((photo) => ({ "@type": "ImageObject", contentUrl: photo.url, caption: photo.caption, description: photo.alt, ...(photo.width ? { width: photo.width } : {}), ...(photo.height ? { height: photo.height } : {}), ...(photo.credit ? { creditText: photo.credit } : {}), ...(photo.capturedAt ? { dateCreated: photo.capturedAt } : {}) })) }];
  return (
    <>
      {previewItem && (
        <div className="admin-preview-banner">
          <strong>Secure collection preview</strong>
          <span>Only visible to signed-in editors; not indexed.</span>
          <Link href={`/admin/photography/${item._id}/edit`}>Return to editor</Link>
        </div>
      )}
      <PublicShell>
        {editorialPilot ? (
          <EditorialCollection item={item} photos={photos} next={next}/>
        ) : (
          <article className="photography-collection">
            <header className="article-hero">
              {isAllowedImageUrl(item.featuredImage) && <Image src={item.featuredImage} alt={item.featuredImageDecorative ? "" : item.imageAlt} fill preload sizes="100vw"/>}
              <div className="container article-hero-content">
                <div className="eyebrow">{item.category || "Photography"}</div>
                <h1 className="display">{item.title}</h1>
                <p>{item.excerpt}</p>
              </div>
            </header>
            <div className="container collection-introduction">
              <nav className="breadcrumbs" aria-label="Breadcrumb">
                <Link href="/">Home</Link><span>›</span>
                <Link href="/photography">Photography</Link><span>›</span><span>{item.title}</span>
              </nav>
              <div className="collection-facts">
                <span>{photos.length} photographs</span>
                {item.location && <span>{item.location}</span>}
                {item.country && <span>{item.country}</span>}
                {item.capturedAt && <span>{item.capturedAt}{item.journeyEnd && ` — ${item.journeyEnd}`}</span>}
              </div>
              {item.content && <div className="collection-rich-introduction" dangerouslySetInnerHTML={{ __html: sanitizeRichText(item.content) }}/>}
            </div>
            <div className="container">
              <ImageLightboxProvider>
                <div className="collection-photo-grid">
                  {photos.map((photo, index) => (
                    <figure key={photo.id} className={photo.width && photo.height && photo.width > photo.height * 1.5 ? "wide" : ""}>
                      <LightboxImage src={photo.url} alt={photo.decorative ? "" : photo.alt} caption={photo.caption} location={photo.location} credit={photo.credit} width={photo.width || 1600} height={photo.height || 1067} preserveAspect sizes="(max-width: 700px) 100vw, 70vw"/>
                      {(photo.caption || photo.location || photo.credit || photo.source) && (
                        <figcaption>
                          <span className="collection-photo-number">{String(index + 1).padStart(2, "0")}</span>
                          <div>
                            {photo.caption && <p>{photo.caption}</p>}
                            {photo.location && <small>{photo.location}</small>}
                            {(photo.credit || photo.source) && <small>{photo.credit && <>Credit: {photo.credit}</>}{photo.source && <>{photo.credit ? " · " : ""}<a href={photo.source} target="_blank" rel="noopener noreferrer">Source</a></>}</small>}
                          </div>
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </ImageLightboxProvider>
              {!photos.length && <p className="empty">Photographs will be added to this collection soon.</p>}
              <Link className="text-link collection-back" href="/photography">← Back to Photography</Link>
            </div>
          </article>
        )}
        {!previewItem && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas).replace(/</g, "\\u003c") }}/>}
        {related && <RelatedStories title="Related articles" items={related.articles}/>}
        {related && !editorialPilot && <RelatedStories title="More photography" items={related.collections}/>}
      </PublicShell>
    </>
  );
}
