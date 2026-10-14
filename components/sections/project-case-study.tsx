import Link from "next/link";
import { isAllowedImageUrl } from "@/lib/images";
import { caseStudyKeys } from "@/lib/site-config-schema";
import { safeExternalUrl } from "@/lib/public-settings";
import { ImageLightboxProvider, LightboxImage } from "@/components/ui/image-lightbox";
import type { ContentItem } from "@/types/content";
export function ProjectCaseStudy({ item }: { item: ContentItem }) {
  const gallery = (item.gallery || []).filter((image) => image && typeof image.url === "string" && isAllowedImageUrl(image.url));
  const labels = { role: "My role", problem: "The problem", goals: "Goals", approach: "Approach", decisions: "Key decisions", challenges: "Challenges", outcome: "Outcome", lessons: "Lessons learned" };
  return <><dl className="project-facts">{item.year && <div><dt>Year</dt><dd>{item.year}</dd></div>}{Boolean(item.technologies?.length) && <div><dt>Technologies</dt><dd>{item.technologies?.join(" · ")}</dd></div>}</dl><div className="dialog-actions">{safeExternalUrl(item.projectUrl) && <a className="button" href={safeExternalUrl(item.projectUrl)} target="_blank" rel="noopener noreferrer">Live project ↗</a>}{safeExternalUrl(item.repositoryUrl) && <a className="button" href={safeExternalUrl(item.repositoryUrl)} target="_blank" rel="noopener noreferrer">Repository ↗</a>}</div>
    {caseStudyKeys.map((key) => typeof item.caseStudy?.[key] === "string" && item.caseStudy[key]?.trim() && <section key={key} className="case-study-section"><h2>{labels[key]}</h2><p className="preserve-lines">{item.caseStudy[key]}</p></section>)}
    {Boolean(gallery.length) && <ImageLightboxProvider><div className="case-study-gallery">{gallery.map((image, index) => <figure key={`${index}:${image.url}`}><LightboxImage preserveAspect src={image.url} alt={image.decorative ? "" : image.alt} caption={image.caption} width={image.width || 1400} height={image.height || 900} sizes="(max-width: 768px) 100vw, 50vw"/>{image.caption && <figcaption>{image.caption}</figcaption>}</figure>)}</div></ImageLightboxProvider>}
    <section className="case-study-section"><h2>Have a project in mind?</h2><Link className="button dark" href="/contact?inquiryType=project">Discuss your project →</Link></section></>;
}
