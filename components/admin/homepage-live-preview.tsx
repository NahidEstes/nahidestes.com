"use client";
/* eslint-disable @next/next/no-img-element */
import { Monitor, Smartphone } from "lucide-react";
import type { HomepageConfig } from "@/lib/homepage-config";
import { sectionLimits, sectionSelection, type HomepageTab, type PreviewData, type PreviewItem } from "@/lib/homepage-editor";
import { isAllowedImageUrl } from "@/lib/images";
import styles from "./homepage-editor.module.css";

export function HomepageLivePreview({ value, active, data, items, device, onDevice }: { value: HomepageConfig; active: HomepageTab; data?: PreviewData; items: PreviewItem[]; device: "desktop" | "mobile"; onDevice: (device: "desktop" | "mobile") => void }) {
  const section = active === "hero" ? null : value.sections[active];
  const chosen = active !== "hero" && active !== "about" ? sectionSelection(value.sections[active]) === "automatic" ? data?.automatic[active] || [] : value.sections[active].references.flatMap((ref) => { const item = items.find((entry) => entry.type === ref.type && entry.id === ref.id); return item ? [item] : []; }).slice(0, sectionLimits[active]) : [];
  const image = active === "hero" ? value.heroImage : active === "about" ? data?.profileImage || "" : "";
  return <aside className={styles.previewPanel} aria-label="Live section preview">
    <div className={styles.previewHeader}><div><strong>Live preview</strong><span>Updates as you type</span></div><div role="group" aria-label="Preview device"><button type="button" title="Desktop preview" aria-label="Desktop preview" aria-pressed={device === "desktop"} onClick={() => onDevice("desktop")}><Monitor size={17}/></button><button type="button" title="Mobile preview" aria-label="Mobile preview" aria-pressed={device === "mobile"} onClick={() => onDevice("mobile")}><Smartphone size={17}/></button></div></div>
    <div className={`${styles.previewStage} ${device === "mobile" ? styles.mobileStage : ""}`}><div className={styles.miniPage}>
      <div className={styles.miniNav}><span>{data?.siteTitle || "Nahid Estes"}</span><span>☰</span></div>
      {active === "hero" ? <div className={styles.miniHero}>{isAllowedImageUrl(image) && <img key={image} src={image} alt=""/>}<div><small>{value.eyebrow}</small><h2>{value.headline || "Your main heading"}</h2><p>{value.description}</p><div className={styles.miniButtons}>{value.primaryLabel && <span>{value.primaryLabel} →</span>}{value.secondaryLabel && <span>{value.secondaryLabel}</span>}</div></div></div> : <div className={`${styles.miniSection} ${active === "photography" ? styles.miniDark : ""}`}>
        {!section?.visible && <div className={styles.hiddenNotice}>This section is hidden on your homepage.</div>}
        <small>{section?.eyebrow}</small><h2>{section?.title || "Section heading"}</h2><p>{section?.description || (active === "about" ? data?.biography : "")}</p>
        {active === "about" ? image && isAllowedImageUrl(image) && <img className={styles.miniAbout} src={image} alt="About section photo"/> : <div className={styles.miniCards}>{chosen.map((item) => <div key={`${item.type}:${item.id}`}>{item.image && <img src={item.image} alt={item.imageAlt}/>}<small>{item.category}</small><h3>{item.title}</h3>{active !== "photography" && <p>{item.excerpt}</p>}</div>)}</div>}
        {active !== "about" && !chosen.length && <p className={styles.previewEmpty}>{sectionSelection(value.sections[active]) === "manual" ? "Choose published content to see it here." : "Featured or latest content will appear here when available."}</p>}
      </div>}
      <div className={styles.miniFooter}>Code. Culture. Camera. Creativity.</div>
    </div></div>
    <p className={styles.previewNote}>Previewing the selected section. Use “Full page preview” to see your complete website.</p>
  </aside>;
}
