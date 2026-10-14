"use client";
import { useState } from "react";

export function ContactForm({ inquiryType = "", projectTypes = [] }: { inquiryType?: string; projectTypes?: string[] }) {
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  return <form className="contact-form" onSubmit={async (event) => {
    event.preventDefault(); const form = event.currentTarget; setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const data = await response.json(); setMessage(typeof data.message === "string" ? data.message : "The request could not be completed.");
      if (response.ok) form.reset();
    } catch { setMessage("Network error. Your form has been kept. Please try again."); }
    finally { setBusy(false); }
  }}><div className="field-grid"><div className="field"><label htmlFor="name">Name</label><input id="name" name="name" required minLength={2} maxLength={80}/></div><div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required maxLength={160}/></div></div>
    <div className="field"><label htmlFor="subject">Subject</label><input id="subject" name="subject" required minLength={3} maxLength={160}/></div>
    <div className="field-grid"><div className="field"><label htmlFor="inquiryType">Inquiry type (optional)</label><select id="inquiryType" name="inquiryType" defaultValue={inquiryType}><option value="">Select an inquiry type</option><option value="general">General</option><option value="project">Project</option><option value="photography">Photography</option><option value="editorial">Editorial</option></select></div><div className="field"><label htmlFor="projectType">Project type (optional)</label><input id="projectType" name="projectType" maxLength={120} list="project-types"/><datalist id="project-types">{projectTypes.map((type) => <option key={type} value={type}/>)}</datalist></div><div className="field"><label htmlFor="budgetRange">Budget range (optional)</label><input id="budgetRange" name="budgetRange" maxLength={120}/></div><div className="field"><label htmlFor="timeline">Timeline (optional)</label><input id="timeline" name="timeline" maxLength={120}/></div></div>
    <div className="field"><label htmlFor="message">Message</label><textarea id="message" name="message" required minLength={10} maxLength={5000}/></div><button className="button dark" disabled={busy}>{busy ? "Sending…" : "Send Message →"}</button><div className="form-message" role="status">{message}</div></form>;
}
