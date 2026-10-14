import type { Metadata } from "next";
import { CollectionDetail } from "@/components/photography/collection-detail";
import { getPublicCollection } from "@/lib/photography";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const item = await getPublicCollection((await params).slug); if (!item) return {};
  const title = item.seoTitle || item.title; const description = item.seoDescription || item.excerpt; const image = item.ogImage || item.featuredImage;
  return { title, description, alternates: { canonical: `/photography/${encodeURIComponent(item.slug)}` }, openGraph: { title, description, type: "website", images: [{ url: image, alt: item.ogImageAlt || item.imageAlt }] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) { return <CollectionDetail slug={(await params).slug}/>; }
