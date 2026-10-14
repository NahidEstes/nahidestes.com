import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { SavedStories } from "@/components/article/saved-stories";
export const metadata: Metadata = { title: "Saved stories", robots: { index: false, follow: false }, alternates: { canonical: "/saved" } };
export default function Page() { return <PublicShell><SavedStories/></PublicShell>; }
