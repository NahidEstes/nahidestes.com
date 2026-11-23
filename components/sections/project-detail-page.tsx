import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { ProjectCaseStudy } from "@/components/sections/project-case-study";
import { getWorkStory } from "@/lib/work-story";
import { isAllowedImageUrl } from "@/lib/images";
import { safeExternalUrl } from "@/lib/public-settings";
import type { ContentItem } from "@/types/content";
import styles from "./project-story.module.css";

export function ProjectDetailPage({ item, related, preview = false }: { item: ContentItem; related: ContentItem[]; preview?: boolean }) {
  const story = getWorkStory(item);
  const hero = item.gallery?.find((photo) => isAllowedImageUrl(photo.url));
  const portrait = hero && (hero.height || 0) > (hero.width || 0);
  const url = `https://nahidestes.com/work/${item.slug}`;
  const schema = { "@context": "https://schema.org", "@type": "CreativeWork", name: item.title, description: item.excerpt, image: new URL(item.featuredImage, "https://nahidestes.com").href, url, author: { "@type": "Person", name: "Nahid Estes" } };
  const next = related[0];
  const projectUrl = safeExternalUrl(item.projectUrl);
  const repositoryUrl = safeExternalUrl(item.repositoryUrl);
  return <>
    {preview && <div className="admin-preview-banner"><strong>Secure draft preview</strong><span>This page is visible only to signed-in editors and is not indexed.</span><Link href={`/admin/projects/${item._id}/edit`}>Return to editor</Link></div>}
    <PublicShell><article className={styles.page}>
      <header id="overview" className={styles.hero}>
        <div className={`container ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <Link href="/work" className={styles.back}>← All projects</Link>
            <div className="eyebrow">Design + Development</div>
            <h1 className="display">Behind{" "}<br/><span>{story.name}</span></h1>
            <p className={styles.intro}>{item.excerpt}</p>
            <div className={styles.badges}><span>{story.platform}</span>{item.tags.slice(0, 1).map((tag) => <span key={tag}>{tag}</span>)}{item.year && <span>{item.year}</span>}</div>
            <dl className={styles.facts}>
              {story.roleSummary && <div><dt>My role</dt><dd title={story.role}>{story.roleSummary}</dd></div>}
              {Boolean(item.technologies?.length) && <div><dt>Stack</dt><dd>{item.technologies?.join(" · ")}</dd></div>}
            </dl>
            <div className={styles.heroLinks}><a href="#challenge">Explore the case study <ArrowDown size={15}/></a>{projectUrl && <a href={projectUrl} target="_blank" rel="noopener noreferrer">Live project <ArrowUpRight size={15}/></a>}{repositoryUrl && <a href={repositoryUrl} target="_blank" rel="noopener noreferrer">Repository <ArrowUpRight size={15}/></a>}</div>
          </div>
          <figure className={`${styles.heroVisual} ${portrait ? styles.portraitHero : ""}`}>
            <div className={styles.visualTop}><span/><span/><span/><p>{story.imageNote}</p></div>
            <div className={styles.heroScreen}><Image src={hero?.url || item.featuredImage} alt={hero?.alt || item.imageAlt} fill sizes="(max-width: 800px) 90vw, 55vw" preload/></div>
            {portrait && <figcaption>{story.imageNote}</figcaption>}
          </figure>
        </div>
      </header>
      <ProjectCaseStudy item={item}/>
      <div className={styles.contact}><div className={`container ${styles.contactGrid}`}>
        <div><div className="eyebrow">Have a project in mind?</div><Link className={styles.talk} href="/contact?inquiryType=project">Let’s talk <span><ArrowUpRight size={26}/></span></Link></div>
        <div className={styles.closingLinks}><Link href="/work">All projects</Link><a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Share project <ArrowUpRight size={13}/></a></div>
        {next && <Link className={styles.next} href={`/work/${next.slug}`}><span>Next project<strong>{next.title}</strong></span><ArrowUpRight size={23}/></Link>}
      </div></div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}/>
    </article></PublicShell>
  </>;
}
