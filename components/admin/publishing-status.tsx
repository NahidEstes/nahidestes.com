"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./admin-types";
import type { PublishSummary } from "@/lib/publishing-job";
export function PublishingStatus({ onRun }: { onRun: () => void }) {
  const [data, setData] = useState<{ lastRun?: PublishSummary; overdue: number; busy: boolean } | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const load = useCallback(async () => { const result = await apiRequest<typeof data>("/api/admin/publishing"); if (result.ok) { setData(result.data); setError(""); } else setError(result.error.message); }, []);
  // Synchronize job status from the server once on mount.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);
  async function run() { setBusy(true); const result = await apiRequest<PublishSummary>("/api/admin/publishing", { method: "POST" }); if (!result.ok) setError(result.error.message); else { onRun(); await load(); } setBusy(false); }
  return <section className="admin-panel"><h2>Publishing automation</h2><p>Timezone: Asia/Riyadh (UTC+03:00). Stored timestamps: UTC. Runs publish up to 20 due items; rerun for a larger backlog.</p>{error && <p role="alert">{error}</p>}{data && <><p><strong>{data.overdue}</strong> overdue · {data.busy ? "Job running" : "Ready"}</p>{data.lastRun ? <><p>Last run: {new Date(data.lastRun.startedAt).toLocaleString("en-GB", { timeZone: "Asia/Riyadh" })} · {data.lastRun.status} · {data.lastRun.published} published · {data.lastRun.skipped} skipped · {data.lastRun.failed.length} failed</p>{data.lastRun.failed.map((failure) => <p key={`${failure.type}:${failure.id}`}><Link href={`/admin/${failure.type}/${failure.id}/edit`}>Review {failure.type} {failure.id}</Link> · {failure.code}</p>)}</> : <p>No publishing job has run yet.</p>}</>}<div className="dialog-actions"><button className="button dark" disabled={busy || data?.busy} onClick={() => void run()}>{busy ? "Publishing…" : data?.lastRun?.failed.length ? "Retry due publishing" : "Run due publishing"}</button><button className="button" disabled={busy} onClick={() => void load()}>Refresh status</button></div><p>Automatic runs require an external scheduler. See docs/site-improvements.md before enabling it.</p></section>;
}
