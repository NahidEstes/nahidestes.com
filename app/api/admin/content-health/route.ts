import { z } from "zod";
import { apiError, apiSuccess, guardAdmin, requireAdminActor } from "@/lib/admin/api";
import { connectDB } from "@/lib/db";
import { contentModels } from "@/lib/content-references";
import { ContentHealthCheck } from "@/models/ContentHealthCheck";
import { CuratedPage } from "@/models/CuratedPage";
import { contentImageFields, structuralIssues } from "@/lib/content-health-core";
import { checkRemoteImage } from "@/lib/remote-image-check";
import { rateLimit } from "@/lib/rate-limit";
import type { ContentKind } from "@/types/content";
const models = { ...contentModels, curated: CuratedPage };
export const maxDuration = 60;
export const GET = guardAdmin(async (request: Request) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  const page = Number(new URL(request.url).searchParams.get("page") || 1); if (!Number.isInteger(page) || page < 1 || page > 100) return apiError(400, "INVALID_PAGE", "Invalid health-report page.");
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Content health is unavailable.");
  const groups = await Promise.all(Object.entries(models).map(async ([type, model]) => { const filter = { deletedAt: null }; const [docs, total] = await Promise.all([model.find(filter).sort({ updatedAt: -1, _id: 1 }).skip((page - 1) * 20).limit(20).maxTimeMS(5000).lean(), model.countDocuments(filter).maxTimeMS(5000)]); return { type, docs, total }; }));
  const references = groups.flatMap((group) => group.docs.flatMap((doc) => [...(doc.references || []), ...(doc.featuredReferences || []), ...(doc.relatedArticles || [])])).filter((ref) => ["posts", "places", "photography", "projects"].includes(ref.type) && /^[a-f\d]{24}$/i.test(ref.id));
  const valid = new Set((await Promise.all((Object.keys(contentModels) as ContentKind[]).map(async (type) => { const ids = references.filter((ref) => ref.type === type).map((ref) => ref.id); if (!ids.length) return []; const docs = await contentModels[type].find({ _id: { $in: ids }, status: "published", deletedAt: null }).select("_id").limit(5000).maxTimeMS(5000).lean(); return docs.map((doc) => `${type}:${doc._id}`); }))).flat());
  const rows = await Promise.all(groups.flatMap((group) => group.docs.map(async (doc) => {
    const id = String(doc._id); const issues = structuralIssues(group.type, doc as Record<string, unknown>); const refs = [...(doc.references || []), ...(doc.featuredReferences || []), ...(doc.relatedArticles || [])];
    if (refs.some((ref) => !valid.has(`${ref.type}:${ref.id}`))) issues.push({ severity: "recommendation", field: "references", code: "UNAVAILABLE_REFERENCE", message: "A related or featured reference is missing, private or in Trash. Review the selection." });
    const remote = await ContentHealthCheck.findById(`${group.type}:${id}`).lean(); const currentUrls = new Set(contentImageFields(doc as Record<string, unknown>).map((image) => image.url));
    for (const result of remote?.results || []) if (currentUrls.has(result.url) && result.severity !== "ok") issues.push({ severity: result.severity, field: "images", code: result.code, message: `Remote image check: ${result.code}. Checked ${result.checkedAt}. Review this image URL.` });
    return { type: group.type, id, title: String(doc.title || "Untitled"), editHref: `/admin/${group.type}/${id}/edit`, checkedAt: new Date().toISOString(), remoteCheckedAt: remote?.checkedAt || null, issues: issues.slice(0, 100), remainingIssues: Math.max(0, issues.length - 100) };
  })));
  return apiSuccess({ rows, page, totalPages: Math.max(1, ...groups.map((group) => Math.ceil(group.total / 20))), checked: rows.length });
});
export const POST = guardAdmin(async (request: Request) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  if (!rateLimit(`remote-health:${auth.actor.id}`, 10, 60 * 60_000)) return apiError(429, "RATE_LIMITED", "Remote checks are limited to ten per hour. Retry later.");
  let body: unknown; try { body = await request.json(); } catch { return apiError(400, "INVALID_JSON", "Invalid request."); }
  const parsed = z.object({ type: z.enum(["posts", "places", "projects", "photography", "curated"]), id: z.string().regex(/^[a-f\d]{24}$/i) }).strict().safeParse(body); if (!parsed.success) return apiError(400, "INVALID_RECORD", "Choose a valid content record.");
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Remote checks are unavailable.");
  const doc = await models[parsed.data.type].findOne({ _id: parsed.data.id, deletedAt: null }).lean(); if (!doc) return apiError(404, "NOT_FOUND", "Content not found.");
  const urls = [...new Set(contentImageFields(doc as Record<string, unknown>).map((image) => image.url))].slice(0, 6); const results = await Promise.all(urls.map(checkRemoteImage));
  await ContentHealthCheck.updateOne({ _id: `${parsed.data.type}:${parsed.data.id}` }, { $set: { checkedAt: new Date(), results } }, { upsert: true });
  return apiSuccess({ checked: results.length, results, note: "At most six unique image URLs are checked per record. HEAD failures may be inconclusive." });
});
