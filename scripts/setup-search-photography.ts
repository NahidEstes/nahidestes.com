import dotenv from "dotenv";
import mongoose from "mongoose";
import { searchableFields } from "../lib/search-core";
import { normalizeCollectionPhotos } from "../lib/photography-core";
import { searchTextIndex } from "../lib/search-indexes";
dotenv.config({ path: ".env.local", quiet: true }); dotenv.config({ quiet: true });
const apply = process.argv.includes("--apply"); const rollback = process.argv.includes("--rollback");
const names = ["posts", "placestories", "projects", "photographygalleries"];
const fields = ["searchText", "searchTitle", "gallery", "images", "photoSchemaVersion"];
const versionFilter = (version: number) => version === 0 ? { $or: [{ version: 0 }, { version: { $exists: false } }] } : { version };
async function main() {
  if (!process.env.MONGODB_URI) throw new Error("Database not configured.");
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, serverSelectionTimeoutMS: 5000 });
  const db = mongoose.connection.db!; const backups = db.collection("codex_search_photography_backup_v1");
  for (const name of names) {
    const collection = db.collection(name); const exists = await db.listCollections({ name }, { nameOnly: true }).hasNext();
    const indexes = exists ? await collection.indexes() : [];
    const text = indexes.filter((index) => index.weights);
    if (rollback) {
      let restored = 0; let skipped = 0;
      for await (const backup of backups.find({ collection: name, recordId: { $exists: true } })) {
        const current = await collection.findOne({ _id: backup.recordId });
        if (!current || Number(current.version || 0) !== backup.version) { skipped++; continue; }
        if (apply) await collection.updateOne({ _id: backup.recordId, ...versionFilter(backup.version) }, { $set: backup.before, ...(backup.absent.length ? { $unset: Object.fromEntries(backup.absent.map((field: string) => [field, ""])) } : {}) });
        restored++;
      }
      const indexBackup = await backups.findOne({ key: `indexes:${name}` });
      if (apply && indexBackup) {
        for (const index of indexes.filter((i) => ["public_search_v1", "public_title_prefix_v1"].includes(String(i.name)))) await collection.dropIndex(String(index.name));
        for (const index of indexBackup.text) { const keys = Object.fromEntries(Object.keys(index.weights).map((key) => [key, "text" as const])); await collection.createIndex(keys, { name: index.name, weights: index.weights, default_language: index.default_language || "english" }); }
      }
      console.log(`${apply ? "Rollback" : "DRY RUN rollback"} ${name}: ${restored} restorable, ${skipped} changed/missing records skipped.`); continue;
    }
    const incompatible = text.filter((index) => index.name !== "public_search_v1");
    if (apply && incompatible.length && !process.argv.includes("--replace-text-indexes")) throw new Error("Existing text indexes require explicit --replace-text-indexes. First review the dry run and take a database backup.");
    let changed = 0;
    for await (const document of collection.find({}, { projection: { title: 1, excerpt: 1, description: 1, gallery: 1, images: 1, photoSchemaVersion: 1, searchTitle: 1, searchText: 1, version: 1 } })) {
      const next: Record<string, unknown> = { ...searchableFields(document) };
      if (name === "photographygalleries") { next.gallery = normalizeCollectionPhotos(document); next.photoSchemaVersion = 1; }
      if (Object.entries(next).every(([key, value]) => JSON.stringify(document[key]) === JSON.stringify(value)) && (name !== "photographygalleries" || !document.images)) continue;
      changed++;
      if (apply) {
        const relevant = name === "photographygalleries" ? fields : fields.slice(0, 2);
        await backups.updateOne({ key: `${name}:${document._id}` }, { $setOnInsert: { key: `${name}:${document._id}`, collection: name, recordId: document._id, version: Number(document.version || 0), before: Object.fromEntries(relevant.filter((field) => document[field] !== undefined).map((field) => [field, document[field]])), absent: relevant.filter((field) => document[field] === undefined), createdAt: new Date() } }, { upsert: true });
        await collection.updateOne({ _id: document._id, ...versionFilter(Number(document.version || 0)) }, { $set: next, ...(name === "photographygalleries" ? { $unset: { images: "" } } : {}) });
      }
    }
    if (apply) {
      await backups.updateOne({ key: `indexes:${name}` }, { $setOnInsert: { key: `indexes:${name}`, text: incompatible, createdAt: new Date() } }, { upsert: true });
      for (const index of incompatible) await collection.dropIndex(String(index.name));
      await collection.createIndex(searchTextIndex, { name: "public_search_v1", default_language: "none" });
      await collection.createIndex({ status: 1, deletedAt: 1, searchTitle: 1 }, { name: "public_title_prefix_v1" });
      await collection.createIndex({ status: 1, deletedAt: 1, publishedAt: -1, _id: 1 });
      if (name === "photographygalleries") await collection.createIndex({ status: 1, deletedAt: 1, order: 1, publishedAt: -1 });
      await collection.createIndex({ slug: 1 }, { unique: true });
    }
    console.log(`${apply ? "Applied" : "DRY RUN"} ${name}: ${changed} records need backfill; ${incompatible.length} legacy text indexes need replacement.`);
  }
  if (!apply) console.log("No records or indexes changed. Review docs/search-photography.md before applying.");
}
main().catch((error) => { console.error(error instanceof Error && !/mongodb|password|credential|query/i.test(error.message) ? error.message : "Setup failed. Check database availability and review the setup guide."); process.exitCode = 1; }).finally(() => mongoose.disconnect());
