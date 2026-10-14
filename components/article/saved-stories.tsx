"use client";
import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/images";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { bookmarkSnapshot, parseBookmarks, referenceKey, subscribeBookmarks, writeBookmarks } from "@/lib/bookmarks";
import { ConfirmationDialog } from "@/components/admin/confirmation-dialog";
type SavedItem = { refKey: string; id: string; type: "posts" | "places"; slug: string; title: string; category: string; image: string; imageAlt: string; readingTime: number; href: string };
export function SavedStories() {
  const raw = useSyncExternalStore(subscribeBookmarks, bookmarkSnapshot, () => "[]"); const parsed = useMemo(() => parseBookmarks(raw), [raw]);
  const [data, setData] = useState<{ items: SavedItem[]; unavailable: number } | null>(null); const [error, setError] = useState(""); const [loading, setLoading] = useState(true); const [retry, setRetry] = useState(0); const [clear, setClear] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError("");
      try {
        const response = await fetch("/api/saved", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ refs: parsed.refs }), signal: controller.signal }); const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Saved stories could not be loaded.");
        if (!controller.signal.aborted) setData(body);
      } catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Network error. Please retry."); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [parsed, retry]);
  function remove(key: string) { if (!writeBookmarks(parsed.refs.filter((ref) => referenceKey(ref) !== key))) setError("This browser does not allow local storage. Nothing was removed."); }
  return <div className="container editorial-section"><div className="eyebrow">Your reading list</div><h1 className="display section-title">Saved stories</h1><p>Stored on this browser only. No account is required.</p>{raw === "unavailable" && <p role="alert">Local storage is unavailable in this browser.</p>}{parsed.invalid && raw !== "unavailable" && <p role="status">Some saved entries could not be read. Valid entries have been kept.</p>}{(parsed.refs.length > 0 || parsed.invalid && raw !== "unavailable") && <button className="button" onClick={() => setClear(true)}>Clear saved stories</button>}{loading && <p role="status">Loading your stories…</p>}{error && <p role="alert">{error} <button className="button" onClick={() => setRetry(retry + 1)}>Retry</button></p>}{!loading && !error && <>{!data?.items.length && <p>No available stories saved yet. <Link className="text-link" href="/journal">Explore the journal →</Link></p>}{Boolean(data?.unavailable) && <p>{data?.unavailable} saved entries are no longer publicly available. <button className="text-link" onClick={() => { if (!writeBookmarks(parsed.refs.filter((ref) => data?.items.some((item) => item.refKey === referenceKey(ref))))) setError("Local storage is unavailable."); }}>Remove unavailable entries</button></p>}<div className="archive-grid">{data?.items.map((item) => <article key={`${item.refKey}:${item.id}`} className="saved-card">{isAllowedImageUrl(item.image) && <Link href={item.href} className="image-wrap"><Image src={item.image} alt={item.imageAlt} fill sizes="(max-width: 768px) 100vw, 33vw"/></Link>}<p className="eyebrow">{item.type === "posts" ? "Journal" : "Places & Culture"} · {item.category}</p><h2><Link href={item.href}>{item.title}</Link></h2><p>{item.readingTime} min read</p><Link className="text-link" href={item.href}>Open story →</Link><button className="button" onClick={() => remove(item.refKey)} aria-label={`Remove ${item.title} from saved stories`}>Remove</button></article>)}</div></>}
    <ConfirmationDialog open={clear} title="Clear saved stories?" description="This removes this browser’s reading list. Articles will not be deleted." confirmLabel="Clear reading list" onClose={() => setClear(false)} onConfirm={() => { if (!writeBookmarks([])) setError("Local storage is unavailable. Your reading list was not cleared."); setClear(false); }}/></div>;
}
