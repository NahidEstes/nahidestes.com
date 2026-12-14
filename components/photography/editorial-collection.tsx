import { ArrowDown, ArrowLeft, ArrowUpRight, Images, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ImageLightboxProvider, LightboxImage } from "@/components/ui/image-lightbox";
import { isAllowedImageUrl } from "@/lib/images";
import { sanitizeRichText } from "@/lib/validation";
import type { ArticleImage, CollectionPhoto, ContentItem } from "@/types/content";
import type { SearchResult } from "@/types/search";
import styles from "./editorial-collection.module.css";

type StoryPhoto = ArticleImage & { credit?: string; source?: string; location?: string };
const number = new Intl.NumberFormat("bn-BD");

function getCover(item: ContentItem, photos: CollectionPhoto[]): StoryPhoto | undefined {
  const selected = photos.find((photo) => photo.url === item.featuredImage);
  if (selected) return selected;
  if (!isAllowedImageUrl(item.featuredImage)) return photos[0];
  return {
    url: item.featuredImage,
    alt: item.imageAlt,
    decorative: item.featuredImageDecorative,
    caption: item.featuredImageCaption,
    width: item.featuredImageWidth,
    height: item.featuredImageHeight,
  };
}

function PhotoCaption({ photo, className = "" }: { photo: StoryPhoto; className?: string }) {
  if (!photo.caption && !photo.credit && !photo.source) return null;
  return (
    <figcaption className={`${styles.caption} ${className}`}>
      {photo.caption && <p>{photo.caption}</p>}
      {(photo.credit || photo.source) && (
        <div className={styles.credit}>
          {photo.credit && <span>ছবি: <bdi>{photo.credit}</bdi></span>}
          {photo.source && <a href={photo.source}>মূল ছবি <ArrowUpRight size={13} aria-hidden="true"/></a>}
        </div>
      )}
    </figcaption>
  );
}

function StoryImage({ photo, cover = false, wide = false }: { photo: StoryPhoto; cover?: boolean; wide?: boolean }) {
  const sizes = cover
    ? "(max-width: 650px) calc(100vw - 32px), (max-width: 1330px) calc(100vw - 112px), 1220px"
    : wide
      ? "(max-width: 650px) calc(100vw - 32px), 650px"
      : "(max-width: 650px) calc(100vw - 32px), (max-width: 960px) calc(100vw - 48px), 48vw";
  return (
    <LightboxImage
      src={photo.url}
      alt={photo.decorative ? "" : photo.alt}
      caption={photo.caption}
      credit={photo.credit}
      location={photo.location}
      width={photo.width ?? 1600}
      height={photo.height ?? 1067}
      className={styles.photo}
      preserveAspect
      priority={cover}
      sizes={sizes}
    />
  );
}

function NextCollection({ next }: { next: SearchResult | null }) {
  return (
    <nav className={`container ${styles.nextArea}`} aria-label="পরের সংগ্রহ">
      {next && (
        <Link className={styles.next} href={next.url} aria-labelledby="next-collection-label next-collection-title">
          {next.image && (
            <div className={styles.nextImage}>
              <Image src={next.image} alt="" fill sizes="(max-width: 650px) calc(100vw - 32px), 40vw"/>
            </div>
          )}
          <div className={styles.nextBody}>
            <div>
              <p className={styles.kicker} id="next-collection-label" lang="en">Next Collection</p>
              <h2 id="next-collection-title" className="display" lang={/\p{Script=Bengali}/u.test(next.title) ? "bn" : "en"}>{next.title}</h2>
              {next.location && <p className={styles.nextLocation}>{next.location}</p>}
            </div>
            <span className={styles.nextArrow}><ArrowUpRight size={24} aria-hidden="true"/></span>
          </div>
        </Link>
      )}
      <Link className={styles.back} href="/photography"><ArrowLeft size={17} aria-hidden="true"/> সব ফটোগ্রাফি সংগ্রহ</Link>
    </nav>
  );
}

export function EditorialCollection({ item, photos, next }: { item: ContentItem; photos: CollectionPhoto[]; next: SearchResult | null }) {
  const cover = getCover(item, photos);
  const gallery = photos.filter((photo) => photo.url !== cover?.url);
  const count = gallery.length + (cover ? 1 : 0);

  return (
    <article className={styles.story} lang="bn">
      <ImageLightboxProvider>
        <header className={styles.hero}>
          <div className={`container ${styles.heroInner}`}>
            <figure className={styles.heroFigure}>
              <div className={`${styles.heroFrame} ${cover ? styles.withCover : ""}`}>
                {cover && <StoryImage photo={cover} cover/>}
                <div className={styles.heroCopy}>
                  <p className={styles.kicker}>ফটো স্টোরি</p>
                  <h1 className="display">{item.title}</h1>
                  {item.excerpt && <p className={styles.excerpt}>{item.excerpt}</p>}
                </div>
              </div>
              {cover && <PhotoCaption photo={cover} className={styles.coverCaption}/>}
            </figure>
          </div>
        </header>

        <div className={`container ${styles.storyBody}`}>
          <nav className={styles.breadcrumb} aria-label="পৃষ্ঠা পথ">
            <Link href="/">হোম</Link><span aria-hidden="true">/</span>
            <Link href="/photography">ফটোগ্রাফি</Link><span aria-hidden="true">/</span>
            <span aria-current="page">{item.title}</span>
          </nav>
          <div className={styles.intro}>
            <div className={styles.facts}>
              {(item.location || item.country) && <span><MapPin size={16} aria-hidden="true"/> {item.location || item.country}</span>}
              {count > 0 && <span><Images size={16} aria-hidden="true"/> {number.format(count)}টি ছবি</span>}
            </div>
            {item.content && <div className={styles.introText} dangerouslySetInnerHTML={{ __html: sanitizeRichText(item.content) }}/>}
            {gallery.length > 0 && <a href="#photo-gallery" className={styles.galleryJump}>ছবিগুলো দেখুন <ArrowDown size={16} aria-hidden="true"/></a>}
          </div>
          {gallery.length > 0 && (
            <section className={styles.gallery} aria-labelledby="photo-gallery">
              <h2 id="photo-gallery" tabIndex={-1} className="display">ছবিতে লালবাগ</h2>
              <div className={styles.galleryGrid}>
                {gallery.map((photo, index) => {
                  const finalFrame = index === gallery.length - 1 && gallery.length % 2 === 1;
                  const isPortrait = Boolean(photo.width && photo.height && photo.width < photo.height);
                  return (
                    <figure key={photo.id} className={finalFrame ? styles.finalFrame : undefined} data-orientation={isPortrait ? "portrait" : "landscape"}>
                      <StoryImage photo={photo} wide={finalFrame}/>
                      <PhotoCaption photo={photo}/>
                    </figure>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </ImageLightboxProvider>
      <NextCollection next={next}/>
    </article>
  );
}
