import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { ContactForm } from "@/components/ui/contact-form";
export const metadata:Metadata={title:"Contact",description:"Contact Nahid Estes about a digital project, photography assignment or editorial collaboration.",alternates:{canonical:"/contact"}};
import { getSettings } from "@/lib/data";
import { serviceConfig } from "@/lib/site-config-schema";
import { publicSettings } from "@/lib/public-settings";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const savedSettings = await getSettings(); const services = serviceConfig(savedSettings.services); const settings = publicSettings(savedSettings); const params = await searchParams;
  const inquiryType = ["general", "project", "photography", "editorial"].includes(String(params.inquiryType)) ? String(params.inquiryType) : "";
  return <PublicShell><section className="inner-hero"><div className="container"><div className="eyebrow">Contact</div><h1 className="display">Let’s make something<br/>meaningful.</h1><p>Have a project or story in mind? Tell me a little about it.</p></div></section><section className="form-shell"><div className="field-grid" style={{ marginBottom: "3rem" }}>{settings.email && <div><p><strong>Write</strong><br/><a href={`mailto:${settings.email}`}>{settings.email}</a></p></div>}{settings.contactDetails.location && <p><strong>Location</strong><br/>{settings.contactDetails.location}</p>}{settings.contactDetails.availability && <p><strong>Availability</strong><br/>{settings.contactDetails.availability}</p>}{settings.contactDetails.phone && <p><strong>Phone</strong><br/>{settings.contactDetails.phone}</p>}</div><ContactForm inquiryType={inquiryType} projectTypes={services.projectTypes}/></section></PublicShell>;
}
