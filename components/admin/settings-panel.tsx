"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "./admin-types";
import { ContactSettings } from "./contact-settings";
import { PasswordPanel } from "./password-panel";
import { BackupPanel } from "./backup-panel";
type Settings = { siteTitle: string; tagline: string; biography: string; profileImage: string; email: string; instagram: string; facebook: string; youtube: string; linkedin: string };
const initial: Settings = { siteTitle: "Nahid Estes", tagline: "Developer · Photographer · Visual Storyteller", biography: "", profileImage: "", email: "", instagram: "", facebook: "", youtube: "", linkedin: "" };
export function SettingsPanel() {
 const [value, setValue] = useState(initial); const [loaded, setLoaded] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState(""); const [retry, setRetry] = useState(0);
 useEffect(() => {
   const controller = new AbortController();
   void apiRequest<(Partial<Settings> & { socialLinks?: Record<string, string> })[]>("/api/admin/settings", { signal: controller.signal }).then((result) => {
     if (controller.signal.aborted) return;
     if (!result.ok) { setError(result.error.message); return; }
     const item = result.data[0]; const values = { ...initial, ...item, ...item?.socialLinks };
     setValue(Object.fromEntries(Object.keys(initial).map((key) => [key, values[key as keyof Settings] === "#" ? "" : String(values[key as keyof Settings] || "")])) as Settings); setLoaded(true); setError("");
   }); return () => controller.abort();
 }, [retry]);
 async function save() {
   setBusy(true); setError(""); setMessage("");
   const payload = { siteTitle: value.siteTitle, tagline: value.tagline, biography: value.biography, profileImage: value.profileImage, email: value.email, socialLinks: { instagram: value.instagram, facebook: value.facebook, youtube: value.youtube, linkedin: value.linkedin } };
   const result = await apiRequest("/api/admin/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) }); setBusy(false);
   if (!result.ok) setError([result.error.message, ...Object.values(result.error.fieldErrors || {}).flat()].join(" ")); else setMessage("Settings saved.");
 }
 return <><div className="admin-top"><h1>Site settings</h1><Link className="text-link" href="/about" target="_blank">Preview About</Link></div><form className="admin-panel admin-form" onSubmit={(e) => { e.preventDefault(); void save(); }}><p>Social links and contact information are shown only when configured. Blank links are hidden.</p>{error && <p role="alert">{error}{!loaded && <button className="button" type="button" onClick={() => setRetry(retry + 1)}>Retry</button>}</p>}{message && <p role="status">{message}</p>}{!loaded && !error && <p role="status">Loading settings…</p>}{(Object.keys(initial) as Array<keyof Settings>).map((key) => <div className="field" key={key}><label htmlFor={`site-setting-${key}`}>{key}</label>{key === "biography" ? <textarea id={`site-setting-${key}`} maxLength={3000} value={value[key]} onChange={(e) => setValue({ ...value, [key]: e.target.value })}/> : <input id={`site-setting-${key}`} type={key === "email" ? "email" : ["profileImage", "instagram", "facebook", "youtube", "linkedin"].includes(key) ? "url" : "text"} value={value[key]} onChange={(e) => setValue({ ...value, [key]: e.target.value })}/>}</div>)}<button className="button dark" disabled={busy || !loaded}>{busy ? "Saving…" : "Save site settings"}</button></form><ContactSettings key={message}/><PasswordPanel/><BackupPanel/></>;
}
