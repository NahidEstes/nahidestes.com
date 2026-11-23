import type { Metadata } from "next";
import { WorkPage } from "@/components/sections/work-page";
export const metadata: Metadata = { title: "Work", description: "Explore Dune & Grills, Homely, Grocery Ecommerce and Steady: web, Android and product design projects by Nahid Estes.", alternates: { canonical: "/work" } };
export default function Page({ searchParams }: { searchParams: Promise<{ category?: string; tag?: string; page?: string }> }) { return <WorkPage searchParams={searchParams}/>; }
