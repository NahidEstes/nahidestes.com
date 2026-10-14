import { z } from "zod";
import { NextResponse } from "next/server";
import { parseBookmarks, referenceKey } from "@/lib/bookmarks";
import { contentModels, publicBases, publicFilter } from "@/lib/content-references";
import { connectDB } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
const input = z.object({ refs: z.array(z.union([z.string().max(180), z.object({ type: z.enum(["posts", "places"]), id: z.string().regex(/^[a-f\d]{24}$/i).optional(), slug: z.string().max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional() }).strict().refine((r) => r.id || r.slug), z.object({ type: z.literal("legacy"), value: z.string().max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) }).strict()])).max(100) }).strict();
export async function POST(request: Request) {
  const respond = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.slice(0, 100) || "local";
  if (!rateLimit(`saved:${ip}`, 60, 60_000)) return respond({ error: "Please wait before trying again." }, 429);
  let parsed; try { const text = await request.text(); if (text.length > 35000) return respond({ error: "Too many saved entries." }, 400); parsed = input.safeParse(JSON.parse(text)); } catch { return respond({ error: "Invalid saved stories." }, 400); }
  if (!parsed.success) return respond({ error: "Invalid saved stories." }, 400);
  const { refs } = parseBookmarks(JSON.stringify(parsed.data.refs));
  try {
    if (!await connectDB()) return respond({ error: "Saved stories are temporarily unavailable." }, 503);
    const groups = await Promise.all((["posts", "places"] as const).map(async (type) => {
      const relevant = refs.filter((ref) => ref.type === type || ref.type === "legacy");
      const ids = relevant.map((ref) => ref.type === "legacy" ? ref.value : ref.id).filter((id): id is string => Boolean(id && /^[a-f\d]{24}$/i.test(id)));
      const slugs = relevant.map((ref) => ref.type === "legacy" ? ref.value : !ref.id ? ref.slug : undefined).filter(Boolean);
      if (!relevant.length) return [];
      const docs = await contentModels[type].find({ ...publicFilter, $or: [{ _id: { $in: ids } }, { slug: { $in: slugs } }] }).select("title slug featuredImage imageAlt category readingTime content sections").limit(100).maxTimeMS(5000).lean();
      return docs.map((doc) => ({ type, id: String(doc._id), slug: String(doc.slug), title: String(doc.title), image: String(doc.featuredImage || ""), imageAlt: String(doc.imageAlt || doc.title), category: String(doc.category || ""), readingTime: Number(doc.readingTime) || Math.max(1, Math.ceil(String(doc.content || "").replace(/<[^>]*>/g, " ").split(/\s+/).length / 200)), href: `${publicBases[type]}/${doc.slug}` }));
    }));
    const rows = groups.flat(); const items = refs.flatMap((ref) => rows.filter((row) => ref.type === "legacy" ? row.id === ref.value || row.slug === ref.value : row.type === ref.type && (ref.id ? row.id === ref.id : row.slug === ref.slug)).map((row) => ({ ...row, refKey: referenceKey(ref) })));
    return respond({ items, unavailable: refs.filter((ref) => !items.some((row) => row.refKey === referenceKey(ref))).length });
  } catch { return respond({ error: "Saved stories could not be loaded. Please retry." }, 503); }
}
