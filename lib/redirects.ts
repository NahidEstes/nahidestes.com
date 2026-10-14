import { ContentRedirect } from "@/models/ContentRedirect";
import { CuratedPage } from "@/models/CuratedPage";
import { contentModels, publicFilter } from "@/lib/content-references";
import { connectDB } from "@/lib/db";
import { DataUnavailableError, demoEnabled } from "@/lib/diagnostics";
import { parseContentPath, redirectBases, type RedirectType } from "@/lib/redirect-core";
export async function canonicalTarget(type: RedirectType, id: string) {
  if (!/^[a-f\d]{24}$/i.test(id)) return null;
  const model = type === "topics" || type === "destinations" ? CuratedPage : contentModels[type];
  const doc = await model.findOne({ _id: id, ...publicFilter, ...(type === "topics" || type === "destinations" ? { kind: type } : {}) }).select("slug").maxTimeMS(5000).lean();
  return doc && parseContentPath(`${redirectBases[type]}/${doc.slug}`) ? `${redirectBases[type]}/${doc.slug}` : null;
}
export async function resolveRedirect(path: string) {
  if (!parseContentPath(path)) return null;
  if (!await connectDB()) { if (demoEnabled()) return null; throw new DataUnavailableError(); }
  const mapping = await ContentRedirect.findOne({ _id: path, enabled: true }).lean(); if (!mapping) return null;
  const target = await canonicalTarget(mapping.targetType, mapping.targetId);
  // Resolve stable target IDs to their current canonical URL. No redirect chain
  // is followed, and unpublished/deleted targets can never be exposed.
  return target && target !== path ? target : null;
}
export async function targetFromPath(path: string) {
  const parsed = parseContentPath(path); if (!parsed) return null;
  const model = parsed.type === "topics" || parsed.type === "destinations" ? CuratedPage : contentModels[parsed.type];
  const doc = await model.findOne({ slug: parsed.slug, ...publicFilter, ...(parsed.type === "topics" || parsed.type === "destinations" ? { kind: parsed.type } : {}) }).select("slug").lean();
  if (doc) return { targetType: parsed.type, targetId: String(doc._id), toPath: path };
  const mapping = await ContentRedirect.findOne({ _id: path, enabled: true }).lean(); if (!mapping) return null;
  const toPath = await canonicalTarget(mapping.targetType, mapping.targetId); return toPath ? { targetType: mapping.targetType as RedirectType, targetId: String(mapping.targetId), toPath } : null;
}
export async function assertUnreservedPath(type: RedirectType, slug: string) {
  if (await ContentRedirect.exists({ _id: `${redirectBases[type]}/${slug}` })) throw new Error("REDIRECT_CONFLICT");
}
export async function reserveSlugRedirect(type: RedirectType, id: string, oldSlug: string, newSlug: string, wasPublished: boolean) {
  if (oldSlug === newSlug) return;
  const fromPath = `${redirectBases[type]}/${oldSlug}`; const toPath = `${redirectBases[type]}/${newSlug}`;
  const reserved = await ContentRedirect.findById(toPath).lean();
  if (reserved && (reserved.targetType !== type || reserved.targetId !== id)) throw new Error("REDIRECT_CONFLICT");
  if (!wasPublished || !parseContentPath(fromPath) || !parseContentPath(toPath)) return;
  try { await ContentRedirect.updateOne({ _id: fromPath, targetType: type, targetId: id }, { $set: { toPath, enabled: true }, $setOnInsert: { automatic: true } }, { upsert: true }); }
  catch { throw new Error("REDIRECT_CONFLICT"); }
}
