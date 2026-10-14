"use client";
import { useEffect, useState } from "react";
import type { ContentKind } from "@/types/content";
import type { ContentReference } from "@/lib/content-references";
import { apiRequest, contentLabels } from "./admin-types";
export function ContentReferencePicker({ label, value, types, onChange }: { label: string; value: ContentReference[]; types: ContentKind[]; onChange: (next: ContentReference[]) => void }) {
  const [query, setQuery] = useState(""); const [rows, setRows] = useState<{ type: ContentKind; id: string; title: string }[]>([]); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  const typeKey = types.join(",");
  useEffect(() => {
    const controller = new AbortController(); const timer = setTimeout(async () => {
      setLoading(true); setError(""); const groups = await Promise.all(typeKey.split(",").map(async (type) => { const result = await apiRequest<{ items: { _id: string; title: string }[] }>(`/api/admin/${type}?${new URLSearchParams({ q: query, status: "published", limit: "12" })}`, { signal: controller.signal }); if (!result.ok) { if (!controller.signal.aborted) setError(result.error.message); return []; } return result.data.items.map((row) => ({ type: type as ContentKind, id: row._id, title: row.title })); }));
      if (!controller.signal.aborted) { setRows(groups.flat()); setLoading(false); }
    }, 300); return () => { clearTimeout(timer); controller.abort(); };
  }, [query, typeKey]);
  return <fieldset className="reference-picker"><legend>{label}</legend><label className="field">Search published content<input value={query} maxLength={120} onChange={(e) => setQuery(e.target.value)}/></label>{loading && <p role="status">Loading choices…</p>}{error && <p role="alert">{error}</p>}<ol>{value.map((ref, index) => <li key={`${ref.type}:${ref.id}`}><span>{rows.find((r) => r.type === ref.type && r.id === ref.id)?.title || `${contentLabels[ref.type]} · ${ref.id}`}</span><div className="dialog-actions"><button type="button" disabled={index === 0} onClick={() => { const next = [...value]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next); }}>Up</button><button type="button" disabled={index === value.length - 1} onClick={() => { const next = [...value]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; onChange(next); }}>Down</button><button type="button" onClick={() => onChange(value.filter((_, i) => i !== index))}>Remove</button></div></li>)}</ol><div className="reference-results">{rows.filter((row) => !value.some((ref) => ref.type === row.type && ref.id === row.id)).map((row) => <button key={`${row.type}:${row.id}`} type="button" className="button" disabled={value.length >= 20} onClick={() => onChange([...value, { type: row.type, id: row.id }])}>{row.title} · {contentLabels[row.type]} +</button>)}</div></fieldset>;
}
