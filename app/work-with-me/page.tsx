import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { getSettings } from "@/lib/data";
import { serviceConfig } from "@/lib/site-config-schema";
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> { const config = serviceConfig((await getSettings()).services); return { title: config.heading || "Work with me", description: config.introduction.slice(0, 170) || "Get in touch about your project.", alternates: { canonical: "/work-with-me" }, robots: { index: config.services.length > 0, follow: true } }; }
export default async function Page() {
  const config = serviceConfig((await getSettings()).services);
  const lists = { clientTypes: "Who I work with", projectTypes: "Project types", deliverables: "Deliverables", process: "How we work together" };
  return <PublicShell><section className="inner-hero"><div className="container"><div className="eyebrow">Work with me</div><h1 className="display">{config.heading || "Let’s talk about your project."}</h1>{config.introduction && <p className="preserve-lines">{config.introduction}</p>}</div></section><section className="container editorial-section"><div className="archive-grid">{config.services.map((service, i) => <article className="service-card" key={`${i}:${service.title}`}><h2>{service.title}</h2>{service.description && <p className="preserve-lines">{service.description}</p>}{service.deliverables.length > 0 && <ul>{service.deliverables.map((line, j) => <li key={j}>{line}</li>)}</ul>}</article>)}</div>{(Object.keys(lists) as Array<keyof typeof lists>).map((key) => config[key].length > 0 && <section key={key} className="case-study-section"><h2>{lists[key]}</h2>{key === "process" ? <ol>{config[key].map((line, i) => <li key={i}>{line}</li>)}</ol> : <ul>{config[key].map((line, i) => <li key={i}>{line}</li>)}</ul>}</section>)}{config.availability && <p><strong>Availability:</strong> {config.availability}</p>}<Link className="button dark" href="/contact?inquiryType=project">{config.contactLabel || "Get in touch →"}</Link></section></PublicShell>;
}
