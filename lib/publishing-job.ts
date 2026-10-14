import { randomUUID } from "node:crypto";
import { PublishingJob } from "@/models/PublishingJob";
import { contentModels, publicBases } from "@/lib/content-references";
import { connectDB } from "@/lib/db";
import { searchableFields } from "@/lib/search-core";
import { schemaForCollection, validateContentImageFields } from "@/lib/validation";
import type { ContentKind } from "@/types/content";
export type PublishSummary = { startedAt: string; finishedAt?: string; status: "running" | "completed" | "failed"; published: number; skipped: number; failed: { type: ContentKind; id: string; code: string }[]; source: "cron" | "manual" };
const key = "publish-scheduled";
export async function runPublishingJob(source: "cron" | "manual", invalidate: (path: string) => void = () => {}) {
  if (!await connectDB()) throw new Error("Database unavailable");
  const owner = randomUUID(); const now = new Date();
  try { await PublishingJob.create({ _id: key, leaseUntil: new Date(0) }); } catch (error) { if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error; }
  const summary: PublishSummary = { startedAt: now.toISOString(), status: "running", published: 0, skipped: 0, failed: [], source };
  const lock = await PublishingJob.findOneAndUpdate({ _id: key, leaseUntil: { $lte: now } }, { $set: { owner, leaseUntil: new Date(now.getTime() + 120_000), lastRun: summary } }, { returnDocument: "after" });
  if (!lock) return { busy: true as const };
  try {
    await Promise.all((Object.keys(contentModels) as ContentKind[]).map(async (type) => {
      const model = contentModels[type]; const due = { status: "scheduled", deletedAt: null, scheduledAt: { $lte: now } };
      const docs = await model.find({ ...due, $or: [{ publishingRetryAt: null }, { publishingRetryAt: { $lte: now } }] }).sort({ scheduledAt: 1, _id: 1 }).limit(5).maxTimeMS(5000).lean();
      for (const doc of docs) {
        const id = String(doc._id);
        try {
          // Select only accepted fields: legacy documents have unrelated metadata.
          const candidate = { ...doc, status: "published", publishedAt: new Date(doc.scheduledAt).toISOString(), scheduledAt: undefined };
          const schema = schemaForCollection(type, false); const keys = Object.keys((schema as typeof import("@/lib/validation").projectCreateSchema).shape);
          const fields = Object.fromEntries(keys.filter((key) => candidate[key as keyof typeof candidate] !== undefined).map((key) => [key, candidate[key as keyof typeof candidate]]));
          const parsed = schema.safeParse(fields);
          if (!parsed.success || Object.keys(validateContentImageFields(candidate)).length) { summary.failed.push({ type, id, code: "VALIDATION_REQUIRED" }); await model.updateOne({ _id: doc._id, ...due, version: doc.version }, { $set: { publishingRetryAt: new Date(now.getTime() + 15 * 60_000) } }); continue; }
          const version = Number(doc.version || 0); const versionFilter = version ? { version } : { $or: [{ version: 0 }, { version: { $exists: false } }] };
          const result = await model.updateOne({ _id: doc._id, ...due, ...versionFilter }, { $set: { status: "published", publishedAt: doc.scheduledAt, scheduledAt: null, ...searchableFields(doc) }, $inc: { version: 1 }, $addToSet: { publishedSlugs: doc.slug }, $unset: { publishingRetryAt: "" } }).maxTimeMS(5000);
          if (!result.modifiedCount) { summary.skipped++; continue; }
          summary.published++; invalidate(`${publicBases[type]}/${doc.slug}`); invalidate(publicBases[type]);
        } catch { summary.failed.push({ type, id, code: "PUBLISH_FAILED" }); await model.updateOne({ _id: doc._id, ...due, version: doc.version }, { $set: { publishingRetryAt: new Date(now.getTime() + 15 * 60_000) } }).catch(() => {}); }
      }
    }));
    if (summary.published) for (const path of ["/", "/search", "/sitemap.xml"]) invalidate(path);
    summary.status = summary.failed.length ? "failed" : "completed";
    return { busy: false as const, summary };
  } catch { summary.status = "failed"; throw new Error("Publishing job failed"); }
  finally { summary.finishedAt = new Date().toISOString(); await PublishingJob.updateOne({ _id: key, owner }, { $set: { leaseUntil: new Date(0), lastRun: summary }, $unset: { owner: "" } }); }
}
export async function publishingStatus() {
  const doc = await PublishingJob.findById(key).lean();
  const overdue = await Promise.all(Object.values(contentModels).map((model) => model.countDocuments({ status: "scheduled", deletedAt: null, scheduledAt: { $lte: new Date() } }).maxTimeMS(5000)));
  return { lastRun: doc?.lastRun as PublishSummary | undefined, busy: Boolean(doc?.owner && new Date(doc.leaseUntil).getTime() > Date.now()), overdue: overdue.reduce((sum, n) => sum + n, 0) };
}
