import { CuratedPublicPage, curatedMetadata } from "@/components/sections/curated-page";
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props) { return curatedMetadata("topics", (await params).slug); }
export default async function Page({ params, searchParams }: Props) { return <CuratedPublicPage kind="topics" slug={(await params).slug} params={await searchParams}/>; }
