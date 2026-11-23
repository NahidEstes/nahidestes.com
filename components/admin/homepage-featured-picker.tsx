"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from "lucide-react";
import { apiRequest, type ApiResult } from "./admin-types";
import { moveFeatured, sectionLimits, sectionTypes, type FeaturedSection, type PreviewItem } from "@/lib/homepage-editor";
import type { ContentReference } from "@/lib/content-references";
import styles from "./homepage-editor.module.css";

export type ContentSearch = (type: string, query: string, ids: string[], signal?: AbortSignal) => Promise<ApiResult<{ choices: PreviewItem[]; selected: PreviewItem[] }>>;
export const searchHomepageContent: ContentSearch = (type, q, ids, signal) => apiRequest(`/api/admin/homepage-content?${new URLSearchParams({ type, q, ids: ids.join(",") })}`, { signal });

export function HomepageFeaturedPicker({ section, value, onChange, onItems, known, search = searchHomepageContent, error }: { section: FeaturedSection; value: ContentReference[]; onChange: (items: ContentReference[]) => void; onItems: (items: PreviewItem[]) => void; known: PreviewItem[]; search?: ContentSearch; error?: string }) {
  const [query, setQuery] = useState(""); const [choices, setChoices] = useState<PreviewItem[]>([]); const [loading, setLoading] = useState(false); const [loadError, setLoadError] = useState(""); const [retry, setRetry] = useState(0); const [announcement, setAnnouncement] = useState("");
  const dragIndex = useRef<number | null>(null); const type = sectionTypes[section]; const idKey = value.map((ref) => ref.id).join(","); const limit = sectionLimits[section];
  useEffect(() => {
    const controller = new AbortController(); const timer = setTimeout(() => {
      setLoading(true); setLoadError("");
      void search(type, query, idKey.split(",").filter(Boolean), controller.signal).then((result) => {
        if (controller.signal.aborted) return; setLoading(false);
        if (!result.ok) { setLoadError(result.error.message); return; }
        setChoices(result.data.choices); onItems([...result.data.choices, ...result.data.selected]);
      });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, type, idKey, retry, search, onItems]);
  const lookup = new Map(known.map((item) => [`${item.type}:${item.id}`, item]));
  function move(from: number, to: number) { onChange(moveFeatured(value, from, to)); setAnnouncement(`Moved item ${from + 1} to position ${to + 1}.`); }
  return <div id={`homepage-sections-${section}-references`} tabIndex={-1} className={styles.featuredPicker}>
    <div className={styles.pickerHeading}><strong>Featured content</strong><span>{value.length} selected · {limit} shown on homepage</span></div>
    <p className={styles.help}>Drag the handle to reorder, or use the arrow buttons. Only published content can be selected.</p>
    {error && <p className={styles.fieldError} role="alert">{error}</p>}
    <ol className={styles.selectedList}>{value.map((reference, index) => {
      const item = lookup.get(`${reference.type}:${reference.id}`);
      return <li key={`${reference.type}:${reference.id}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (dragIndex.current !== null) move(dragIndex.current, index); dragIndex.current = null; }}>
        <span draggable tabIndex={0} role="button" aria-label={`Reorder ${item?.title || `item ${index + 1}`}; use up and down arrow keys`} onKeyDown={(event) => { if (event.key === "ArrowUp" && index > 0) { event.preventDefault(); move(index, index - 1); } if (event.key === "ArrowDown" && index < value.length - 1) { event.preventDefault(); move(index, index + 1); } }} onDragStart={(event) => { dragIndex.current = index; event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(index)); }} onDragEnd={() => { dragIndex.current = null; }} className={styles.dragHandle}><GripVertical size={18}/></span>
        {item?.image ? <img src={item.image} alt=""/> : <span className={styles.cardPlaceholder}>—</span>}
        <div className={styles.selectedInfo}><strong>{item?.title || (loading ? "Loading selected item…" : "Unavailable item")}</strong><small>{item?.category || "Remove this item if it is no longer published."}</small></div>
        <div className={styles.reorderButtons}><button type="button" aria-label={`Move ${item?.title || "item"} up`} disabled={index === 0} onClick={() => move(index, index - 1)}><ArrowUp size={15}/></button><button type="button" aria-label={`Move ${item?.title || "item"} down`} disabled={index === value.length - 1} onClick={() => move(index, index + 1)}><ArrowDown size={15}/></button><button type="button" aria-label={`Remove ${item?.title || "item"}`} onClick={() => onChange(value.filter((_, itemIndex) => itemIndex !== index))}><X size={15}/></button></div>
      </li>;
    })}</ol>
    <label className={styles.field}>Find content to feature<input type="search" value={query} maxLength={120} placeholder="Search published content…" onChange={(event) => setQuery(event.target.value)}/></label>
    {loadError && <p role="alert" className={styles.fieldError}>{loadError} <button type="button" onClick={() => setRetry((count) => count + 1)}>Retry</button></p>}
    {loading && <p role="status" className={styles.help}>Loading published content…</p>}
    <div className={styles.choices}>{choices.filter((item) => !value.some((ref) => ref.id === item.id)).map((item) => <button type="button" key={item.id} disabled={value.length >= limit} onClick={() => onChange([...value, { type, id: item.id }])}>{item.image ? <img src={item.image} alt=""/> : <span className={styles.cardPlaceholder}>—</span>}<span><strong>{item.title}</strong><small>{item.category}</small></span><Plus size={17}/></button>)}</div>
    {!loading && !loadError && !choices.length && <p className={styles.empty}>No published items match your search.</p>}
    <span className={styles.srOnly} role="status">{announcement}</span>
  </div>;
}
