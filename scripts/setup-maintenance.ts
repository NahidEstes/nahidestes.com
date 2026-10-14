import dotenv from "dotenv";
import mongoose from "mongoose";
dotenv.config({ path: ".env.local", quiet: true }); dotenv.config({ quiet: true });
async function main() {
  if (!process.env.MONGODB_URI) throw new Error("Database not configured.");
  const client = new mongoose.mongo.MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect(); const db = client.db(); const apply = process.argv.includes("--apply");
    const indexes: { collection: string; key: Record<string, 1 | -1>; options?: { name: string; unique?: boolean; expireAfterSeconds?: number } }[] = [
      { collection: "curatedpages", key: { kind: 1, slug: 1 }, options: { name: "curated_url_unique_v1", unique: true } },
      { collection: "curatedpages", key: { kind: 1, status: 1, deletedAt: 1 }, options: { name: "curated_public_v1" } },
      { collection: "securityratebuckets", key: { expiresAt: 1 }, options: { name: "security_rate_expiry_v1", expireAfterSeconds: 0 } },
      { collection: "contactmessages", key: { status: 1, createdAt: -1, _id: -1 }, options: { name: "inbox_status_date_v1" } },
      ...["posts", "placestories", "projects", "photographygalleries"].map((collection) => ({ collection, key: { status: 1, deletedAt: 1, scheduledAt: 1, _id: 1 } as Record<string, 1>, options: { name: "due_publishing_v1" } })),
    ];
    for (const spec of indexes) {
      const exists = await db.listCollections({ name: spec.collection }, { nameOnly: true }).hasNext(); const current = exists ? await db.collection(spec.collection).indexes() : [];
      const present = current.some((index) => JSON.stringify(index.key) === JSON.stringify(spec.key) && Boolean(index.unique) === Boolean(spec.options?.unique) && index.expireAfterSeconds === spec.options?.expireAfterSeconds);
      if (!present && apply) await db.collection(spec.collection).createIndex(spec.key, spec.options);
      console.log(`${apply ? "CHECK/APPLY" : "DRY RUN"} ${spec.collection}: ${present ? "index already present" : apply ? "index created" : "index required"}.`);
    }
    if (!apply) console.log("No records, collections or indexes changed. This script never replaces existing indexes or backfills records.");
  } finally { await client.close(); }
}
main().catch(() => { console.error("Maintenance setup failed. Review index compatibility and database availability; no credentials were logged."); process.exitCode = 1; });
