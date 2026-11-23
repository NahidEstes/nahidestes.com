"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, ExternalLink, Eye, Loader2, Save } from "lucide-react";
import { apiRequest, type ApiResult } from "./admin-types";
import { useToast } from "./toast-provider";
import { homepageConfigSchema, type HomepageConfig } from "@/lib/homepage-config";
import { homepageDestinations, homepageFieldId, homepageTabs, sectionSelection, tabForHomepageField, type FeaturedSection, type HomepageSection, type HomepageTab, type PreviewData, type PreviewItem } from "@/lib/homepage-editor";
import { HomepageImagePicker, type MediaServices } from "./homepage-image-picker";
import { HomepageFeaturedPicker, type ContentSearch } from "./homepage-featured-picker";
import { HomepageLivePreview } from "./homepage-live-preview";
import styles from "./homepage-editor.module.css";

type Persist = (value: HomepageConfig, preview: boolean) => Promise<ApiResult<HomepageConfig>>;
const persistHomepage: Persist = (value, preview) => apiRequest("/api/admin/site-config/homepage", { method: preview ? "POST" : "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(value) });

type FieldProps = { path: string; label: string; value: string; onChange: (value: string) => void; error?: string; help?: string; multiline?: boolean; maxLength?: number; onBlur: () => void };
function EditorField({ path, label, value, onChange, error, help, multiline, maxLength, onBlur }: FieldProps) {
  const id = homepageFieldId(path); const shared = { id, value, maxLength, onBlur, "aria-invalid": Boolean(error), "aria-describedby": `${id}-help${error ? ` ${id}-error` : ""}`, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value) };
  return <div className={styles.field}><label htmlFor={id}>{label}</label>{multiline ? <textarea {...shared} rows={path.endsWith("headline") || path.endsWith("title") ? 2 : 3}/> : <input {...shared}/>}<div className={styles.fieldMeta}><small id={`${id}-help`}>{help}</small>{maxLength && <span>{value.length}/{maxLength}</span>}</div>{error && <p id={`${id}-error`} className={styles.fieldError} role="alert">{error}</p>}</div>;
}
function Destination({ path, value, onChange, error, onBlur }: { path: string; value: string; onChange: (value: string) => void; error?: string; onBlur: () => void }) {
  const [custom, setCustom] = useState(Boolean(value && !homepageDestinations.some((option) => option.value === value)));
  const selected = custom || value && !homepageDestinations.some((option) => option.value === value) ? "custom" : value;
  return <div className={styles.field}><label htmlFor={homepageFieldId(path)}>Button destination</label><select id={homepageFieldId(path)} value={selected} onBlur={onBlur} aria-invalid={Boolean(error)} aria-describedby={error ? `${homepageFieldId(path)}-error` : undefined} onChange={(event) => { setCustom(event.target.value === "custom"); onChange(event.target.value === "custom" ? "" : event.target.value); }}><option value="">Choose a destination</option>{homepageDestinations.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}<option value="custom">Custom link…</option></select>{selected === "custom" && <input aria-label="Custom button link" value={value} placeholder="/your-page or https://…" onBlur={onBlur} onChange={(event) => onChange(event.target.value)}/>}<small>Choose a page or a section, or add your own link.</small>{error && <p id={`${homepageFieldId(path)}-error`} className={styles.fieldError} role="alert">{error}</p>}</div>;
}

export function HomepageSettings() {
  const [initial, setInitial] = useState<HomepageConfig>(); const [data, setData] = useState<PreviewData>(); const [error, setError] = useState(""); const [previewError, setPreviewError] = useState(""); const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([apiRequest<HomepageConfig>("/api/admin/site-config/homepage", { signal: controller.signal }), apiRequest<PreviewData>("/api/admin/homepage-preview-data", { signal: controller.signal })]).then(([config, preview]) => {
      if (controller.signal.aborted) return;
      if (config.ok) { setInitial(config.data); setError(""); } else setError(config.error.message);
      if (preview.ok) { setData(preview.data); setPreviewError(""); } else setPreviewError(preview.error.message);
    });
    return () => controller.abort();
  }, [retry]);
  if (!initial) return <div className={styles.loadState}><h1>Homepage editor</h1>{error ? <><p role="alert">{error}</p><button type="button" className={styles.outlineButton} onClick={() => setRetry((value) => value + 1)}>Retry loading</button></> : <p role="status">Loading your homepage…</p>}</div>;
  return <HomepageEditor initialValue={initial} previewData={data} previewError={previewError} onRetryPreview={() => setRetry((value) => value + 1)}/>;
}

export function HomepageEditor({ initialValue, previewData, previewError, onRetryPreview, onPersist = persistHomepage, search, mediaServices }: { initialValue: HomepageConfig; previewData?: PreviewData; previewError?: string; onRetryPreview?: () => void; onPersist?: Persist; search?: ContentSearch; mediaServices?: MediaServices }) {
  const [value, setValue] = useState(initialValue); const [baseline, setBaseline] = useState(JSON.stringify(initialValue)); const [active, setActive] = useState<HomepageTab>("hero");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop"); const [showPreview, setShowPreview] = useState(false); const [busy, setBusy] = useState<"save" | "preview" | null>(null);
  const [touched, setTouched] = useState<Set<string>>(new Set()); const [submitted, setSubmitted] = useState(false); const [serverError, setServerError] = useState(""); const [serverFields, setServerFields] = useState<Record<string, string[]>>({}); const [previewReady, setPreviewReady] = useState(false); const [savedAt, setSavedAt] = useState("");
  const [extraItems, setExtraItems] = useState<Record<string, PreviewItem>>({}); const { notify } = useToast();
  const dirty = JSON.stringify(value) !== baseline;
  const validation = useMemo(() => homepageConfigSchema.safeParse(value), [value]);
  const errors = useMemo(() => { const map: Record<string, string> = {}; if (!validation.success) for (const issue of validation.error.issues) { const key = issue.path.join("."); map[key] ||= issue.message; } for (const [key, messages] of Object.entries(serverFields)) map[key] = messages.join(" "); return map; }, [validation, serverFields]);
  const items = useMemo(() => [...(previewData?.selected || []), ...Object.values(previewData?.automatic || {}).flat(), ...Object.values(extraItems)], [previewData, extraItems]);
  const rememberItems = useCallback((entries: PreviewItem[]) => setExtraItems((previous) => { const next = { ...previous }; for (const item of entries) next[`${item.type}:${item.id}`] = item; return next; }), []);
  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const navigate = (event: MouseEvent) => { const link = (event.target as Element)?.closest?.("a[href]") as HTMLAnchorElement | null; if (!link || link.target === "_blank" || link.getAttribute("href")?.startsWith("#") || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; if (!window.confirm("You have unsaved homepage changes. Leave without saving?")) { event.preventDefault(); event.stopPropagation(); } };
    window.addEventListener("beforeunload", unload); document.addEventListener("click", navigate, true);
    return () => { window.removeEventListener("beforeunload", unload); document.removeEventListener("click", navigate, true); };
  }, [dirty]);
  function touch(path: string) { setTouched((previous) => new Set(previous).add(path)); }
  function updateRoot(key: "heroImage" | "heroAlt" | "eyebrow" | "headline" | "description" | "primaryLabel" | "primaryHref" | "secondaryLabel" | "secondaryHref", next: string) { setValue((previous) => ({ ...previous, [key]: next })); setServerFields({}); setServerError(""); }
  function updateSection(key: HomepageSection, patch: Partial<HomepageConfig["sections"][HomepageSection]>) { setValue((previous) => ({ ...previous, sections: { ...previous.sections, [key]: { ...previous.sections[key], ...patch } } })); setServerFields({}); setServerError(""); }
  const errorFor = (path: string) => submitted || touched.has(path) ? errors[path] : undefined;
  function field(path: string, label: string, text: string, update: (text: string) => void, help: string, maxLength: number, multiline = false) { return <EditorField path={path} label={label} value={text} onChange={update} onBlur={() => touch(path)} error={errorFor(path)} help={help} maxLength={maxLength} multiline={multiline}/>; }
  async function persist(preview: boolean) {
    setSubmitted(true); setServerError(""); setServerFields({});
    const parsed = homepageConfigSchema.safeParse(value);
    if (!parsed.success) { const path = parsed.error.issues[0].path.join("."); setActive(tabForHomepageField(path)); requestAnimationFrame(() => document.getElementById(homepageFieldId(path))?.focus()); notify("Please check the highlighted fields.", "error"); return; }
    const snapshot = parsed.data;
    const previewWindow = preview ? window.open("about:blank", "_blank") : null;
    if (previewWindow) previewWindow.opener = null;
    setBusy(preview ? "preview" : "save");
    let result: ApiResult<HomepageConfig>;
    try { result = await onPersist(snapshot, preview); } catch { result = { ok: false, error: { code: "NETWORK_ERROR", message: "Could not save. Check your connection and try again." } }; }
    setBusy(null);
    if (!result.ok) { previewWindow?.close(); setServerError(result.error.message); setServerFields(result.error.fieldErrors || {}); const first = Object.keys(result.error.fieldErrors || {})[0]; if (first) setActive(tabForHomepageField(first)); notify(result.error.message, "error"); return; }
    if (preview) { setPreviewReady(true); if (previewWindow) previewWindow.location.replace("/admin/homepage-preview"); notify("Full page preview is ready."); }
    else { setValue(snapshot); setBaseline(JSON.stringify(snapshot)); setSavedAt(new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date())); notify("Homepage updated successfully."); }
  }
  const tab = homepageTabs.find((item) => item.key === active)!;
  return <div className={styles.editor}>
    <header className={styles.toolbar}><div><div className={styles.overline}>Website content</div><h1>Homepage editor</h1><p>Update your photos, words and featured content.</p></div><div className={styles.toolbarRight}><span role="status" className={dirty ? styles.unsaved : styles.saved}>{dirty ? "● Unsaved changes" : <><Check size={14}/> All changes saved{savedAt && ` · ${savedAt}`}</>}</span><div className={styles.toolbarButtons}><a href="/" target="_blank" rel="noreferrer" className={styles.siteLink}>View site <ExternalLink size={14}/></a><button type="button" className={styles.outlineButton} disabled={Boolean(busy)} onClick={() => void persist(true)}>{busy === "preview" ? <Loader2 size={16}/> : <Eye size={16}/>} Full page preview</button><button type="button" className={styles.primaryButton} disabled={Boolean(busy) || !dirty} onClick={() => void persist(false)}>{busy === "save" ? <Loader2 size={16}/> : <Save size={16}/>} {busy === "save" ? "Saving…" : "Save changes"}</button></div></div></header>
    {serverError && <div role="alert" className={styles.errorBanner}>{serverError} Your changes are still in the editor.</div>}
    {submitted && Object.keys(errors).length > 0 && <div role="alert" className={styles.errorBanner}>Check the highlighted fields before saving.</div>}
    {previewReady && <div className={styles.previewReady}>Full page preview is ready. <a href="/admin/homepage-preview" target="_blank" rel="noreferrer">Open preview <ExternalLink size={13}/></a></div>}
    <div className={styles.layout}>
      <nav className={styles.sectionTabs} aria-label="Homepage sections">{homepageTabs.map((section) => { const invalid = submitted && Object.keys(errors).some((path) => tabForHomepageField(path) === section.key); return <button type="button" key={section.key} aria-current={active === section.key ? "page" : undefined} onClick={() => { setActive(section.key); setShowPreview(false); }}><span>{section.label}{section.key !== "hero" && !value.sections[section.key].visible && <small>Hidden</small>}</span>{invalid ? <span className={styles.errorDot}>!</span> : <ChevronRight size={14}/>}</button>; })}</nav>
      <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void persist(false); }}>
        <div className={styles.panelHeading}><div><h2>{tab.label}</h2><p>{tab.description}</p></div><button className={styles.mobilePreviewButton} type="button" onClick={() => { setShowPreview((previous) => !previous); if (!showPreview) requestAnimationFrame(() => document.getElementById("homepage-live-preview")?.scrollIntoView({ behavior: "smooth", block: "start" })); }}><Eye size={16}/>{showPreview ? "Hide preview" : "Show preview"}</button></div>
        <fieldset className={styles.formFields} disabled={Boolean(busy)}>
        {active === "hero" ? <>
          <div className={styles.groupHeading}><h3>Cover photo</h3><p>The large background photo at the top of your homepage.</p></div>
          <div id={homepageFieldId("heroImage")} tabIndex={-1}><HomepageImagePicker url={value.heroImage} alt={value.heroAlt} services={mediaServices} onChange={(url) => { setValue((previous) => ({ ...previous, heroImage: url, heroAlt: "" })); touch("heroAlt"); setServerFields({}); }}/>{errorFor("heroImage") && <p className={styles.fieldError} role="alert">{errorFor("heroImage")}</p>}</div>
          {field("heroAlt", "Image description", value.heroAlt, (next) => updateRoot("heroAlt", next), "Describe the photo for visitors using screen readers. Update this when you change the photo.", 220)}
          <div className={styles.divider}/><div className={styles.groupHeading}><h3>Your introduction</h3><p>Make the first few lines feel like you.</p></div>
          {field("eyebrow", "Small introduction", value.eyebrow, (next) => updateRoot("eyebrow", next), "A short line above the main heading, such as “Welcome to my world”.", 120)}
          {field("headline", "Main heading", value.headline, (next) => updateRoot("headline", next), "Use a new line where you want the heading to break.", 180, true)}
          {field("description", "Introduction text", value.description, (next) => updateRoot("description", next), "A short explanation of what you do and what visitors will find.", 1000, true)}
          <div className={styles.divider}/><div className={styles.groupHeading}><h3>Homepage buttons</h3><p>Choose what each button says and where it takes visitors. Clear both fields to hide a button.</p></div>
          {(["primary", "secondary"] as const).map((button) => <div className={styles.buttonSettings} key={button}><h4>{button === "primary" ? "Main button" : "Second button"}</h4>{field(`${button}Label`, "Button text", value[`${button}Label`], (next) => updateRoot(`${button}Label`, next), "Use a short action, such as “View my work”.", 100)}<Destination path={`${button}Href`} value={value[`${button}Href`]} onChange={(next) => updateRoot(`${button}Href`, next)} error={errorFor(`${button}Href`)} onBlur={() => touch(`${button}Href`)}/></div>)}
        </> : <>
          <label className={styles.visibility}><input type="checkbox" checked={value.sections[active].visible} onChange={(event) => updateSection(active, { visible: event.target.checked })}/><span><strong>Show on homepage</strong><small>{value.sections[active].visible ? "Visitors can see this section." : "This section is hidden. Its content is kept for later."}</small></span></label>
          {field(`sections.${active}.eyebrow`, "Small heading", value.sections[active].eyebrow, (next) => updateSection(active, { eyebrow: next }), "The short label above this section’s title.", 120)}
          {field(`sections.${active}.title`, "Section heading", value.sections[active].title, (next) => updateSection(active, { title: next }), "Introduce this part of your homepage.", 180, true)}
          {field(`sections.${active}.description`, "Section description", value.sections[active].description, (next) => updateSection(active, { description: next }), active === "about" ? "Leave blank to use your biography from Site Settings." : "A short introduction to the content below.", 1500, true)}
          {active === "about" ? <p className={styles.aboutNote}>Your profile photo and fallback biography come from <Link href="/admin/settings">Site Settings</Link>.</p> : <>
            <div className={styles.divider}/><div className={styles.groupHeading}><h3>Content selection</h3><p>Let your homepage update automatically, or choose the items yourself.</p></div>
            <div className={styles.selectionModes} role="group" aria-label="Content selection mode">{(["automatic", "manual"] as const).map((mode) => <button key={mode} type="button" aria-pressed={sectionSelection(value.sections[active]) === mode} onClick={() => updateSection(active, { selectionMode: mode })}><strong>{mode === "automatic" ? "Automatic selection" : "Choose manually"}</strong><span>{mode === "automatic" ? active === "journal" ? "Show your latest published articles." : "Show your featured published content." : "Pick the items and set their order."}</span></button>)}</div>
            {sectionSelection(value.sections[active]) === "manual" && <HomepageFeaturedPicker key={active} section={active as FeaturedSection} value={value.sections[active].references} known={items} onItems={rememberItems} search={search} error={errorFor(`sections.${active}.references`)} onChange={(references) => { updateSection(active, { references }); touch(`sections.${active}.references`); }}/>}
          </>}
        </>}
        </fieldset>
      </form>
      <div id="homepage-live-preview" className={`${styles.previewColumn} ${showPreview ? styles.previewVisible : ""}`}><button type="button" className={styles.mobilePreviewButton} onClick={() => setShowPreview(false)}>Back to editing</button>{previewError && <div className={styles.previewWarning}><p>{previewError}</p><button type="button" onClick={onRetryPreview}>Retry preview content</button></div>}<HomepageLivePreview value={value} active={active} data={previewData} items={items} device={device} onDevice={setDevice}/></div>
    </div>
  </div>;
}
