import { PublicSearchPage } from "@/components/search/search-page";
export const metadata = { title: "Search", description: "Search projects, photography and stories by Nahid Estes.", robots: { index: false, follow: true } };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) { return <PublicSearchPage params={await searchParams}/>; }
