import Image from "next/image";
import { ArrowRight, Boxes, CalendarDays, ChartNoAxesCombined, CookingPot, PackageCheck, PackagePlus, Search, ShoppingBag, ShoppingCart, Timer } from "lucide-react";
import sanitizeHtml from "sanitize-html";
import type { CSSProperties } from "react";
import { isAllowedImageUrl } from "@/lib/images";
import { getWorkStory, type StoryIcon } from "@/lib/work-story";
import { ImageLightboxProvider, LightboxImage } from "@/components/ui/image-lightbox";
import type { ContentItem } from "@/types/content";
import styles from "./project-story.module.css";
import { ProjectSectionNav } from "./project-section-nav";

const icons = { cart: ShoppingCart, kitchen: CookingPot, bag: ShoppingBag, items: PackagePlus, restock: Boxes, search: Search, fulfil: PackageCheck, calendar: CalendarDays, timer: Timer, progress: ChartNoAxesCombined };
function FlowIcon({ name }: { name: StoryIcon }) { const Icon = icons[name]; return <Icon size={27} strokeWidth={1.35} aria-hidden="true"/>; }

export function ProjectCaseStudy({ item }: { item: ContentItem }) {
  const story = getWorkStory(item);
  const study = item.caseStudy || {};
  const gallery = (item.gallery || []).filter((photo) => photo && typeof photo.url === "string" && isAllowedImageUrl(photo.url));
  const decisionImage = gallery[1] || gallery[0];
  const sections = [
    { id: "overview", label: "Overview", show: true },
    { id: "challenge", label: "Challenge", show: Boolean(study.problem || study.goals || item.content) },
    { id: "solution", label: "Solution", show: Boolean(study.approach) },
    { id: "decisions", label: "Decisions", show: Boolean(story.decisions.length || study.challenges) },
    { id: "screens", label: "Screens", show: Boolean(gallery.length) },
    { id: "learnings", label: "Learnings", show: Boolean(study.lessons || study.outcome) },
  ].filter((section) => section.show);

  return <>
    <ProjectSectionNav sections={sections}/>
    <div className={`container ${styles.body}`}>
      {sections.some((section) => section.id === "challenge") && <section id="challenge" className={styles.row}>
        <h2 className={styles.sectionTitle}><span>01</span>The challenge</h2>
        <div><div className={styles.challengeColumns}>{study.problem && <p>{study.problem}</p>}{study.goals && <p>{study.goals}</p>}</div>
          {item.content && <details className={styles.featureDetails}><summary>Explore the project features</summary><div className={styles.featureContent} dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.content, { allowedTags: ["p", "h2", "h3", "blockquote", "ul", "ol", "li", "strong", "em", "a"], allowedAttributes: { a: ["href", "target", "rel"] } }) }}/></details>}
        </div>
      </section>}
      {study.approach && <section id="solution" className={styles.row}>
        <h2 className={styles.sectionTitle}><span>02</span>{story.solutionTitle}</h2>
        <div><p className={styles.approach}>{study.approach}</p>{story.steps.length > 0 && <ol className={styles.flow} aria-label="Product workflow">{story.steps.map((step, index) => <li key={step.title}><div className={styles.flowIcon}><FlowIcon name={step.icon}/></div><h3>{step.title}</h3><p>{step.description}</p>{index < story.steps.length - 1 && <ArrowRight className={styles.flowArrow} size={25} strokeWidth={1} aria-hidden="true"/>}</li>)}</ol>}</div>
      </section>}
      {(story.decisions.length > 0 || study.challenges) && <section id="decisions" className={styles.decisionSection}>
        <div><h2 className={styles.sectionTitle}><span>03</span>Key decisions</h2><dl className={styles.decisionList}>{story.decisions.map((decision) => <div key={decision.title}><dt>{decision.title}</dt><dd>{decision.text}</dd></div>)}</dl>{study.challenges && <details className={styles.featureDetails}><summary>The implementation challenge</summary><p>{study.challenges}</p></details>}</div>
        {decisionImage && <figure className={`${styles.decisionImage} ${(decisionImage.height || 0) > (decisionImage.width || 0) ? styles.mobileDecision : ""}`}><div><Image src={decisionImage.url} alt={decisionImage.alt} width={decisionImage.width || 1400} height={decisionImage.height || 900} sizes="(max-width: 800px) 90vw, 45vw"/></div><figcaption>{decisionImage.caption || decisionImage.alt}</figcaption></figure>}
      </section>}
      {gallery.length > 0 && <section id="screens" className={styles.screens} aria-label="Project screenshots">
        <div className={styles.screensIntro}><div className="eyebrow">A closer look</div><h2>Inside{" "}<br/>the interface</h2><p>{story.imageNote}. Select a screen to explore the details.</p></div>
        <ImageLightboxProvider><div className={`${styles.screenGrid} ${gallery.length === 1 ? styles.singleScreen : ""}`} style={{ "--screen-count": Math.min(gallery.length, 4) } as CSSProperties}>{gallery.map((photo, index) => <figure key={`${index}:${photo.url}`}><div className={styles.screenImage}><LightboxImage src={photo.url} alt={photo.decorative ? "" : photo.alt} caption={photo.caption} width={photo.width || 1400} height={photo.height || 900} sizes="(max-width: 600px) 80vw, (max-width: 800px) 40vw, 25vw"/></div><figcaption><span>{String(index + 1).padStart(2, "0")}</span>{photo.caption || photo.alt}</figcaption></figure>)}</div></ImageLightboxProvider>
      </section>}
    </div>
    {(study.lessons || study.outcome) && <section id="learnings" className={styles.learnings}><div className={`container ${styles.row}`}><h2 className={styles.sectionTitle}><span>04</span>Lessons learned</h2><div>{study.lessons && <p className={styles.lessonLead}>{study.lessons}</p>}{study.outcome && <div className={styles.outcome}><h3>Where the project stands</h3><p>{study.outcome}</p></div>}</div></div></section>}
  </>;
}
