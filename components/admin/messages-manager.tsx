"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "./admin-types";
import { ConfirmationDialog } from "./confirmation-dialog";
import { useToast } from "./toast-provider";
type Message = { _id: string; name: string; email: string; subject: string; message?: string; internalNote?: string; status: "unread" | "read" | "archived"; createdAt: string; inquiryType?: string; projectType?: string; budgetRange?: string; timeline?: string };
type Inbox = { items: Message[]; unread: number; page: number; total: number; totalPages: number };
export function MessagesManager() {
  const { notify } = useToast(); const [q, setQ] = useState(""); const [status, setStatus] = useState("all"); const [page, setPage] = useState(1);
  const [data, setData] = useState<Inbox | null>(null); const [selected, setSelected] = useState<Message | null>(null); const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [confirm, setConfirm] = useState(false); const sequence = useRef(0);
  const load = useCallback(async () => {
    const seq = ++sequence.current; setLoading(true); setError("");
    const result = await apiRequest<Inbox>(`/api/admin/inbox?${new URLSearchParams({ q, status, page: String(page) })}`);
    if (seq !== sequence.current) return;
    if (result.ok) { setData(result.data); window.dispatchEvent(new Event("nahid-inbox")); } else setError(result.error.message);
    setLoading(false);
  }, [q, status, page]);
  useEffect(() => { const timer = setTimeout(() => void load(), 250); return () => { clearTimeout(timer); }; }, [load]);
  async function open(id: string) {
    setBusy(true); const result = await apiRequest<Message>(`/api/admin/messages/${id}`); setBusy(false);
    if (result.ok) { setSelected(result.data); setNote(result.data.internalNote || ""); } else notify(result.error.message, "error");
  }
  async function update(payload: Record<string, unknown>) {
    if (!selected) return; setBusy(true);
    const result = await apiRequest<Message>(`/api/admin/messages/${selected._id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    setBusy(false); if (result.ok) { setSelected(result.data); notify("Message updated.", "success"); void load(); } else notify(result.error.message, "error");
  }
  async function remove() {
    if (!selected) return; setBusy(true); const result = await apiRequest(`/api/admin/messages/${selected._id}`, { method: "DELETE" }); setBusy(false);
    if (result.ok) { setConfirm(false); setSelected(null); notify("Message permanently deleted.", "success"); void load(); } else notify(result.error.message, "error");
  }
  return <><div className="admin-top"><h1>Messages</h1><span>{data?.unread ?? "—"} unread</span></div>
    <div className="admin-panel field-grid"><div className="field"><label htmlFor="inbox-search">Search name, email, subject or message</label><input id="inbox-search" value={q} maxLength={120} onChange={(e) => { setQ(e.target.value); setPage(1); }}/></div><div className="field"><label htmlFor="inbox-status">Status</label><select id="inbox-status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>{["all", "unread", "read", "archived"].map((value) => <option key={value}>{value}</option>)}</select></div></div>
    {error && <div className="admin-panel" role="alert">{error} <button className="button" onClick={() => void load()}>Retry</button></div>}
    <div className="management-grid"><section className="admin-panel" aria-label="Inbox" aria-busy={loading}>{loading ? <p role="status">Loading messages…</p> : !error && !data?.items.length ? <p>No messages match these filters.</p> : data?.items.map((item) => <button key={item._id} className={`inbox-row ${selected?._id === item._id ? "selected" : ""}`} disabled={busy} onClick={() => void open(item._id)}><strong>{item.subject || "Message"}</strong><span>{item.name} · {item.email}</span><small>{item.status} · {new Date(item.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Riyadh" })} (Riyadh)</small></button>)}<div className="dialog-actions"><button className="button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {data?.totalPages || 1}</span><button className="button" disabled={page >= (data?.totalPages || 1) || loading} onClick={() => setPage(page + 1)}>Next</button></div></section>
      <section className="admin-panel" aria-label="Message detail">{selected ? <><h2>{selected.subject}</h2><p>{selected.name} · <a href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(`Re: ${selected.subject}`)}`}>Reply by email</a></p><p>{new Date(selected.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Riyadh" })} (Asia/Riyadh)</p><p className="preserve-lines">{selected.message}</p>{(["inquiryType", "projectType", "budgetRange", "timeline"] as const).map((key) => selected[key] && <p key={key}><strong>{key}</strong>: {selected[key]}</p>)}<div className="dialog-actions"><button className="button" disabled={busy} onClick={() => void update({ status: selected.status === "unread" ? "read" : "unread" })}>{selected.status === "unread" ? "Mark read" : "Mark unread"}</button><button className="button" disabled={busy} onClick={() => void update({ status: selected.status === "archived" ? "read" : "archived" })}>{selected.status === "archived" ? "Unarchive" : "Archive"}</button></div><form onSubmit={(e) => { e.preventDefault(); void update({ internalNote: note }); }}><div className="field"><label htmlFor="internal-note">Internal note (admin only)</label><textarea id="internal-note" maxLength={5000} value={note} onChange={(e) => setNote(e.target.value)}/></div><button className="button" disabled={busy}>Save note</button></form><button className="button danger" disabled={busy} onClick={() => setConfirm(true)}>Delete permanently</button></> : <p>Select a message to read its full details.</p>}</section></div>
    <ConfirmationDialog open={confirm} title="Delete this message?" description="This permanently removes the message and its internal note. It cannot be undone." confirmLabel="Delete message" busy={busy} onClose={() => setConfirm(false)} onConfirm={() => void remove()}/></>;
}
