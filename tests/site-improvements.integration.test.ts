import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { prepareSearchFixtures, testImage } from "./search-fixtures";
import { contentModels, resolvePublicReferences } from "../lib/content-references";
import { runPublishingJob, publishingStatus } from "../lib/publishing-job";
import { CuratedPage } from "../models/CuratedPage";
import { curatedItems, getCuratedPage } from "../lib/curated";
import { curatedSchema } from "../lib/curated-core";
import { reserveSlugRedirect, resolveRedirect } from "../lib/redirects";
import { User } from "../models/User";
import { allowPasswordAttempt, changeAdminPassword, consumePasswordReset, issuePasswordReset, resetAdminPassword } from "../lib/password-security";
import { createEncryptedBackup, restoreBackupToIsolatedDatabase } from "../lib/database-backup";
import { authOptions } from "../lib/auth";
test("maintenance workflows and encrypted backup restoration use only isolated MongoDB databases", { timeout: 180000 }, async (t) => {
  const database = `nahidestes_qa_improvements_${Date.now()}`; const restoreDatabase = `nahidestes_restore_test_${Date.now()}`; const uri = `mongodb://127.0.0.1:27017/${database}`; const restoreUri = `mongodb://127.0.0.1:27017/${restoreDatabase}`; const previous = process.env.MONGODB_URI; let directory = ""; let archive = ""; let restoreClient: mongoose.mongo.MongoClient | undefined;
  process.env.MONGODB_URI = uri;
  try {
    await mongoose.connect(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 }); const db = mongoose.connection.db!; await prepareSearchFixtures(db);
    const post = (await db.collection("posts").findOne({ slug: "qa-fixture-0-0" }))!; const draft = (await db.collection("posts").findOne({ slug: "qa-fixture-0-9" }))!;
    await t.test("public references and curated pages cannot expose drafts, schedules or trash", async () => {
      const refs = await resolvePublicReferences([{ type: "posts", id: String(post._id) }, { type: "posts", id: String(draft._id) }]); assert.equal(refs.length, 1);
      const data = curatedSchema.parse({ kind: "topics", title: "QA curated stories", slug: "qa-curated-stories", introduction: "An editorial test introduction that provides meaningful context for this isolated collection of public stories and photographs.", status: "published", references: [{ type: "posts", id: String(post._id) }, { type: "posts", id: String(draft._id) }] }); await CuratedPage.create(data);
      const publicPage = await getCuratedPage("topics", data.slug); assert.ok(publicPage); assert.equal((await curatedItems(publicPage)).total, 1);
      await CuratedPage.create({ ...data, title: "Draft curated", slug: "qa-curated-draft", status: "draft" }); assert.equal(await getCuratedPage("topics", "qa-curated-draft"), null);
    });
    await t.test("scheduled publishing is idempotent, respects trash/future records and records individual failures", async () => {
      const due = new Date(Date.now() - 60_000); const future = new Date(Date.now() + 86400_000);
      for (const model of Object.values(contentModels)) { await model.updateMany({ status: "scheduled" }, { $set: { scheduledAt: due } }); }
      await contentModels.posts.create({ title: "Invalid scheduled QA", slug: "qa-invalid-scheduled", status: "scheduled", scheduledAt: due, excerpt: "Missing required data", publishedAt: due });
      const futureDoc = await contentModels.posts.create({ title: "Future QA", slug: "qa-future", status: "scheduled", scheduledAt: future, publishedAt: future, excerpt: "A future scheduled test article.", content: "<p>Future content</p>", category: "QA", featuredImage: testImage, imageAlt: "QA landscape" });
      await contentModels.posts.create({ title: "Trashed QA", slug: "qa-trashed-due", status: "scheduled", scheduledAt: due, publishedAt: due, deletedAt: due });
      const invalidated: string[] = []; const first = await runPublishingJob("manual", (path) => invalidated.push(path)); assert.equal(first.busy, false); if (first.busy) return;
      assert.equal(first.summary.published, 4); assert.ok(first.summary.failed.some((failure) => failure.code === "VALIDATION_REQUIRED")); assert.ok(invalidated.includes("/sitemap.xml"));
      const second = await runPublishingJob("manual"); assert.equal(second.busy, false); if (!second.busy) assert.equal(second.summary.published, 0);
      assert.equal((await contentModels.posts.findById(futureDoc._id).lean())?.status, "scheduled"); assert.equal((await contentModels.posts.findOne({ slug: "qa-trashed-due" }).lean())?.status, "scheduled"); assert.ok((await publishingStatus()).overdue >= 1);
      assert.equal((await contentModels.posts.findOne({ slug: "qa-fixture-0-10" }).lean())?.publishedAt.toISOString(), due.toISOString());
    });
    await t.test("stored redirects follow stable IDs directly across multiple slug changes", async () => {
      await reserveSlugRedirect("posts", String(post._id), post.slug, "qa-renamed-one", true); await contentModels.posts.updateOne({ _id: post._id }, { $set: { slug: "qa-renamed-one" } }); assert.equal(await resolveRedirect(`/journal/${post.slug}`), "/journal/qa-renamed-one");
      await reserveSlugRedirect("posts", String(post._id), "qa-renamed-one", "qa-renamed-two", true); await contentModels.posts.updateOne({ _id: post._id }, { $set: { slug: "qa-renamed-two" } }); assert.equal(await resolveRedirect(`/journal/${post.slug}`), "/journal/qa-renamed-two"); assert.equal(await resolveRedirect("/journal/qa-renamed-one"), "/journal/qa-renamed-two");
      await contentModels.posts.updateOne({ _id: post._id }, { $set: { status: "draft" } }); assert.equal(await resolveRedirect(`/journal/${post.slug}`), null); await contentModels.posts.updateOne({ _id: post._id }, { $set: { status: "published" } });
      await assert.rejects(reserveSlugRedirect("posts", String(draft._id), draft.slug, post.slug, true), /REDIRECT_CONFLICT/);
    });
    await t.test("password change and hashed single-use recovery invalidate JWT versions and never create accounts", async () => {
      const originalPassword = randomUUID(); const nextPassword = randomUUID(); const admin = await User.create({ name: "QA admin", email: "qa-admin@example.test", passwordHash: await bcrypt.hash(originalPassword, 12), role: "admin" });
      const jwt = authOptions.callbacks!.jwt as unknown as (args: { token: Record<string, unknown> }) => Promise<Record<string, unknown>>;
      assert.equal((await jwt({ token: { sub: String(admin._id), role: "admin", authVersion: 0 } })).invalid, false);
      assert.equal(await changeAdminPassword(String(admin._id), "incorrect", nextPassword), false); assert.equal(await changeAdminPassword(String(admin._id), originalPassword, nextPassword), true);
      assert.equal((await jwt({ token: { sub: String(admin._id), role: "admin", authVersion: 0 } })).invalid, true);
      const stored = await User.findById(admin._id).select("+passwordHash").lean(); assert.ok(await bcrypt.compare(nextPassword, stored!.passwordHash)); assert.equal(stored!.passwordHash.includes(nextPassword), false);
      const token = await issuePasswordReset(String(admin._id)); assert.ok(token); const tokenRecord = await User.findById(admin._id).select("+resetTokenHash +resetTokenExpiresAt").lean(); assert.notEqual(tokenRecord!.resetTokenHash, token); assert.equal(JSON.stringify(tokenRecord).includes(token), false);
      assert.equal(await consumePasswordReset(token, randomUUID()), true); assert.equal(await consumePasswordReset(token, randomUUID()), false);
      const expired = await issuePasswordReset(String(admin._id), new Date(Date.now() - 16 * 60_000)); assert.ok(expired); assert.equal(await consumePasswordReset(expired, randomUUID()), false);
      for (let i = 0; i < 5; i++) assert.equal(await allowPasswordAttempt(String(admin._id)), true); assert.equal(await allowPasswordAttempt(String(admin._id)), false);
      assert.equal(await resetAdminPassword("missing@example.test", randomUUID()), false); assert.equal(await User.countDocuments(), 1);
    });
    await t.test("maintenance setup dry run is read-only and explicit setup is idempotent", async () => {
      const namesBefore = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).sort();
      const run = (args: string[]) => spawnSync(process.execPath, ["--import", "tsx", "scripts/setup-maintenance.ts", ...args], { env: process.env, encoding: "utf8", windowsHide: true, timeout: 30000 });
      assert.equal(run([]).status, 0); assert.deepEqual((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).sort(), namesBefore);
      assert.equal(run(["--apply"]).status, 0); assert.equal(run(["--apply"]).status, 0);
    });
    await t.test("encrypted native archive restores BSON records, roles and indexes into an empty isolated database", async () => {
      directory = await mkdtemp(join(tmpdir(), "nahid-backup-qa-")); archive = join(directory, "fixture.archive.enc"); const encryptionKey = randomBytes(32).toString("hex");
      await createEncryptedBackup(uri, archive, encryptionKey); const bytes = await readFile(archive); assert.equal(bytes.includes(Buffer.from("qa-admin@example.test")), false); assert.equal(bytes.includes(Buffer.from("PRIVATE_SENTINEL")), false);
      await assert.rejects(restoreBackupToIsolatedDatabase(restoreUri, archive, randomBytes(32).toString("hex"), database));
      restoreClient = new mongoose.mongo.MongoClient(restoreUri); await restoreClient.connect(); await restoreBackupToIsolatedDatabase(restoreUri, archive, encryptionKey, database); const restored = restoreClient.db(restoreDatabase);
      for (const collection of await db.listCollections({}, { nameOnly: true }).toArray()) { assert.equal(await restored.collection(collection.name).countDocuments(), await db.collection(collection.name).countDocuments()); const expectedIndexes = (await db.collection(collection.name).indexes()).map((index) => ({ key: index.key, unique: index.unique || false, weights: index.weights })).sort((a, b) => JSON.stringify(a.key).localeCompare(JSON.stringify(b.key))); const actualIndexes = (await restored.collection(collection.name).indexes()).map((index) => ({ key: index.key, unique: index.unique || false, weights: index.weights })).sort((a, b) => JSON.stringify(a.key).localeCompare(JSON.stringify(b.key))); assert.deepEqual(actualIndexes, expectedIndexes); }
      assert.equal((await restored.collection("posts").findOne({ _id: post._id }))?.slug, "qa-renamed-two"); assert.equal((await restored.collection("users").findOne({ email: "qa-admin@example.test" }))?.role, "admin");
      await assert.rejects(restoreBackupToIsolatedDatabase(restoreUri, archive, encryptionKey, database), /empty/);
      await assert.rejects(restoreBackupToIsolatedDatabase("mongodb://127.0.0.1:27017/nahidestes", archive, encryptionKey, database), /isolated/);
    });
  } finally {
    // Exact test names only. Never delete or restore the application database.
    if (restoreClient && /^nahidestes_restore_test_\d+$/.test(restoreDatabase)) { await restoreClient.db(restoreDatabase).dropDatabase(); await restoreClient.close(); }
    if (mongoose.connection.db?.databaseName === database && /^nahidestes_qa_improvements_\d+$/.test(database)) await mongoose.connection.db.dropDatabase(); await mongoose.disconnect();
    if (archive) await unlink(archive).catch(() => {}); if (directory) await rmdir(directory).catch(() => {});
    if (previous === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous;
  }
});
