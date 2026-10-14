import { PublicSearchPage } from "@/components/search/search-page";
export const metadata = { title: "Photography", description: "Curated photography collections by Nahid Estes.", alternates: { canonical: "/photography" } };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) { return <PublicSearchPage params={await searchParams} photography/>; }
