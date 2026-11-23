"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Link2, Upload, X } from "lucide-react";
import { isAllowedImageUrl } from "@/lib/images";
import { apiRequest, type ApiResult } from "./admin-types";
import type { MediaPhoto } from "@/lib/homepage-editor";
import { useModalFocus } from "@/components/ui/use-modal-focus";
import styles from "./homepage-editor.module.css";

export type MediaServices = {
  upload: (file: File) => Promise<ApiResult<MediaPhoto>>;
  library: (q: string, page: number, signal?: AbortSignal) => Promise<ApiResult<{ items: MediaPhoto[]; hasMore: boolean }>>;
};
const defaultServices: MediaServices = {
  upload(file) { const form = new FormData(); form.set("file", file); return apiRequest("/api/upload", { method: "POST", body: form }); },
  library(q, page, signal) { return apiRequest(`/api/admin/media?${new URLSearchParams({ q, page: String(page) })}`, { signal }); },
};

export function HomepagePhoto({ url, alt, className = "" }: { url: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  return <div className={className}>{url && isAllowedImageUrl(url) && !failed ? <img src={url} alt={alt} referrerPolicy="no-referrer" onError={() => setFailed(true)}/> : <span className={styles.photoFallback}>{failed ? "Photo could not be loaded. Check the image link or choose another photo." : "Choose a photo to see its preview."}</span>}</div>;
}

export function HomepageImagePicker({ url, alt, onChange, services = defaultServices }: { url: string; alt: string; onChange: (url: string) => void; services?: MediaServices }) {
  const [open, setOpen] = useState(false); const [tab, setTab] = useState("upload");
  const [link, setLink] = useState(url); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState(""); const [page, setPage] = useState(1); const [photos, setPhotos] = useState<MediaPhoto[]>([]); const [hasMore, setHasMore] = useState(false); const [retry, setRetry] = useState(0);
  const dialog = useRef<HTMLDivElement>(null); const changeButton = useRef<HTMLButtonElement>(null); const fileInput = useRef<HTMLInputElement>(null);
  const uploadInFlight = useRef(false);
  const close = useCallback(() => { if (uploadInFlight.current) return; setOpen(false); changeButton.current?.focus(); }, []);
  useModalFocus(open, dialog, close);
  useEffect(() => {
    if (!open || tab !== "library") return;
    const controller = new AbortController();
    const timer = setTimeout(() => { setBusy(true); setError(""); void services.library(query, page, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setBusy(false);
      if (!result.ok) { setError(result.error.message); return; }
      setPhotos((previous) => page === 1 ? result.data.items : [...previous, ...result.data.items]); setHasMore(result.data.hasMore);
    }); }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, tab, query, page, retry, services]);
  async function upload(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setError("Choose a JPG, PNG or WebP photo."); return; }
    if (file.size > 3 * 1024 * 1024) { setError("Choose a photo smaller than 3 MB."); return; }
    uploadInFlight.current = true; setBusy(true); setError("");
    const result = await services.upload(file); uploadInFlight.current = false; setBusy(false);
    if (!result.ok) { setError(result.error.message); return; }
    onChange(result.data.url); setOpen(false); changeButton.current?.focus();
  }
  function choose(value: string) { onChange(value); setOpen(false); changeButton.current?.focus(); }
  return <>
    <HomepagePhoto key={url} url={url} alt={alt || "Current cover photo"} className={styles.coverPhoto}/>
    <div className={styles.photoActions}><button ref={changeButton} type="button" className={styles.outlineButton} onClick={() => { setOpen(true); setLink(url); setError(""); }}><ImagePlus size={17}/> Change photo</button><span>Wide landscape photos work best.</span></div>
    {open && <div className={styles.modalBackdrop}><div className={styles.modal} ref={dialog} role="dialog" aria-modal="true" aria-labelledby="homepage-photo-title" tabIndex={-1}>
      <div className={styles.modalHeading}><div><h2 id="homepage-photo-title">Choose a cover photo</h2><p>Upload a photo, reuse one from your library, or paste an image link.</p></div><button type="button" onClick={close} disabled={busy} aria-label="Close photo chooser"><X size={20}/></button></div>
      <div className={styles.photoTabs} role="group" aria-label="Photo source">{[["upload", "Upload photo"], ["library", "Media library"], ["link", "Paste URL"]].map(([key, label]) => <button type="button" key={key} disabled={busy} aria-pressed={tab === key} onClick={() => { setTab(key); setError(""); }}>{label}</button>)}</div>
      {error && <div className={styles.errorBanner} role="alert">{error}{tab === "library" && <button type="button" onClick={() => setRetry((value) => value + 1)}>Retry</button>}</div>}
      {tab === "upload" && <div className={styles.dropzone} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!busy) void upload(event.dataTransfer.files[0]); }}><Upload size={32}/><h3>Drop a photo here</h3><p>JPG, PNG or WebP · Up to 3 MB<br/>Photos are optimised for your website.</p><input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy} onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ""; }}/><button className={styles.primaryButton} type="button" disabled={busy} onClick={() => fileInput.current?.click()}>{busy ? "Uploading photo…" : "Browse photos"}</button></div>}
      {tab === "library" && <><label className={styles.field}>Search your photos<input type="search" maxLength={120} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }}/></label><div className={styles.mediaGrid}>{photos.map((photo) => <button type="button" key={photo.id} disabled={busy} onClick={() => choose(photo.url)}><img src={photo.url} alt={photo.name}/><span>{photo.name}</span><small>{photo.width} × {photo.height}</small></button>)}</div>{!busy && !error && !photos.length && <p className={styles.empty}>No photos found. Upload your first photo or try another search.</p>}{busy && <p role="status">Loading photos…</p>}{hasMore && <button className={styles.outlineButton} type="button" disabled={busy} onClick={() => setPage((value) => value + 1)}>Load more photos</button>}</>}
      {tab === "link" && <><label className={styles.field}>Image URL<input type="url" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://i.ibb.co/…/photo.jpg"/><small>Use a direct image link from ImgBB, Unsplash, Pexels or Cloudinary.</small></label><HomepagePhoto key={link} url={link} alt="Photo link preview" className={styles.linkPreview}/><button type="button" className={styles.primaryButton} disabled={!isAllowedImageUrl(link)} onClick={() => choose(link)}><Link2 size={16}/> Use this photo</button></>}
    </div></div>}
  </>;
}
