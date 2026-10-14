"use client";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { apiRequest } from "./admin-types";
import { changePasswordSchema } from "@/lib/password-policy";
export function PasswordPanel() {
  const [value, setValue] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" }); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [success, setSuccess] = useState(false);
  return <section className="admin-panel"><h2>Admin password</h2><p>Use a unique password of at least 12 characters, up to 72 UTF-8 bytes. Changing it signs out all existing sessions.</p><form className="admin-form" onSubmit={async (e) => {
    e.preventDefault(); const parsed = changePasswordSchema.safeParse(value); if (!parsed.success) { setError(parsed.error.issues.map((i) => i.message).join(" ")); return; }
    setBusy(true); setError(""); const result = await apiRequest("/api/admin/password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) }); setBusy(false);
    if (!result.ok) { setError(result.error.message); return; } setValue({ currentPassword: "", newPassword: "", confirmPassword: "" }); setSuccess(true); await signOut({ callbackUrl: "/admin/login" });
  }}>{(["currentPassword", "newPassword", "confirmPassword"] as const).map((key) => <div className="field" key={key}><label htmlFor={`password-${key}`}>{key === "currentPassword" ? "Current password" : key === "newPassword" ? "New password" : "Confirm new password"}</label><input id={`password-${key}`} type="password" autoComplete={key === "currentPassword" ? "current-password" : "new-password"} required disabled={success} value={value[key]} onChange={(e) => setValue({ ...value, [key]: e.target.value })}/></div>)}{error && <p role="alert">{error}</p>}{success && <p role="status">Password changed. Sign in again.</p>}<button className="button dark" disabled={busy || success}>{busy ? "Changing…" : "Change password"}</button></form><h3>Forgotten password recovery</h3><p>Email recovery is not available: no transactional email provider is configured. The server owner can use <code>npm run reset:admin -- --apply</code> in a private terminal. See docs/site-improvements.md. No newsletter service is used for recovery.</p></section>;
}
