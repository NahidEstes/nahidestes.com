import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdminActor } from "@/lib/admin/api";
import { getSettings } from "@/lib/data";
import { HomePage } from "@/components/sections/home-page";
import { homepageConfig } from "@/lib/homepage-config";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Private homepage preview", robots: { index: false, follow: false } };
export default async function Page() { const auth = await requireAdminActor(["admin"]); if ("response" in auth) redirect("/admin/login"); const settings = await getSettings(); return <><div className="admin-preview-banner"><strong>Private homepage preview</strong><span>The live homepage has not changed until you save.</span><Link href="/admin/homepage">Return to settings</Link></div><HomePage homepage={homepageConfig(settings.homepageDraft || settings.homepage)}/></>; }
