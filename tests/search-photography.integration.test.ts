import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { parseSearchParams } from "../lib/search-core";
import { searchPublicContent, buildSearchPipeline } from "../lib/search";
import { prepareSearchFixtures, testCollectionNames } from "./search-fixtures";
import { relatedCollectionContent, getPublicCollection } from "../lib/photography";
import { spawnSync } from "node:child_process";
import { PhotographyGallery } from "../models/PhotographyGallery";
import { photographyCreateSchema, sanitizeContentPayload } from "../lib/validation";
import { normalizeCollectionPhotos } from "../lib/photography-core";
test("indexed public search, collection compatibility, references and migration against isolated local MongoDB", async () => {
  const database = `nahidestes_qa_search_${Date.now()}`; const previousUri = process.env.MONGODB_URI;
  process.env.MONGODB_URI = `mongodb://127.0.0.1:27017/${database}`;
  try {
    await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, serverSelectionTimeoutMS: 5000 });
    global.mongooseCache = { conn: mongoose, promise: null };
    const db = mongoose.connection.db!; await prepareSearchFixtures(db);
    const all = await searchPublicContent(parseSearchParams(new URLSearchParams("q=fixture&limit=12")));
    assert.equal(all.pagination.total, 36); assert.deepEqual(all.typeCounts, { posts: 9, places: 9, photography: 9, projects: 9 }); assert.equal(all.results.length, 12);
    assert.equal(JSON.stringify(all).includes("PRIVATE_SENTINEL"), false); assert.equal(all.results[0].title, "Fixture"); assert.equal(all.results[0].type, "projects");
    const next = await searchPublicContent(parseSearchParams(new URLSearchParams("q=fixture&page=2&limit=12"))); assert.equal(new Set([...all.results, ...next.results].map((r) => `${r.type}:${r.id}`)).size, 24);
    const prefix = await searchPublicContent(parseSearchParams(new URLSearchParams("q=fixtu&limit=24"))); assert.equal(prefix.pagination.total, 36);
    const filtered = await searchPublicContent(parseSearchParams(new URLSearchParams("q=fixture&type=photography&location=Test+location&category=Test+category&sort=curated"))); assert.equal(filtered.pagination.total, 4); assert.equal(filtered.results[0].photoCount, 2);
    const caption = await searchPublicContent(parseSearchParams(new URLSearchParams("q=caption&type=photography"))); assert.equal(caption.pagination.total, 9);
    const literal = await searchPublicContent(parseSearchParams(new URLSearchParams("q=%28%5B.*"))); assert.equal(literal.pagination.total, 0);
    assert.equal(await getPublicCollection("qa-fixture-2-9"), null); assert.equal(await getPublicCollection("qa-fixture-2-11"), null); assert.equal((await getPublicCollection("qa-fixture-2-0"))?.photos?.length, 2);
    const publicPost = await db.collection("posts").findOne({ slug: "qa-fixture-0-0" }); const draftPost = await db.collection("posts").findOne({ slug: "qa-fixture-0-9" });
    const related = await relatedCollectionContent(undefined, "Test category", [{ type: "posts", id: String(publicPost!._id) }, { type: "posts", id: String(draftPost!._id) }]); assert.equal(related.articles.length, 1);
    const plan = await db.collection("posts").aggregate(buildSearchPipeline(parseSearchParams(new URLSearchParams("q=fixture")), "posts", 12)).explain("executionStats"); assert.match(JSON.stringify(plan), /TEXT_MATCH|TEXT_OR|IXSCAN/);
    const payload = photographyCreateSchema.parse({ title: "Collectionworkflowtest", slug: "qa-collection-workflow", excerpt: "An isolated collection workflow test description.", featuredImage: "https://i.ibb.co/test/cover.jpg", imageAlt: "Test cover image", category: "Test category", status: "draft", publishedAt: new Date().toISOString(), gallery: [{ id: "workflow-1", url: "https://i.ibb.co/test/first.jpg", alt: "First test photograph", order: 0 }, { id: "workflow-2", url: "https://i.ibb.co/test/second.jpg", alt: "Second test photograph", caption: "Workflow caption", order: 1 }], relatedArticles: [{ type: "posts", id: String(publicPost!._id) }] });
    const created = await PhotographyGallery.create({ ...sanitizeContentPayload(payload), gallery: normalizeCollectionPhotos({ ...payload, photoSchemaVersion: 1 }), photoSchemaVersion: 1 });
    assert.equal(await getPublicCollection(created.slug), null);
    created.gallery = [...created.gallery].reverse().map((photo: Record<string, unknown>, order: number) => ({ ...photo, order })); created.status = "published"; await created.save();
    const published = await getPublicCollection(created.slug); assert.deepEqual(published?.photos?.map((photo) => photo.id), ["workflow-2", "workflow-1"]); assert.equal(published?.photos?.[0].caption, "Workflow caption"); assert.equal(published?.relatedArticles?.[0].id, String(publicPost!._id));
    assert.equal((await searchPublicContent(parseSearchParams(new URLSearchParams("q=Collectionworkflowtest")))).pagination.total, 1);
    created.deletedAt = new Date(); await created.save(); assert.equal(await getPublicCollection(created.slug), null); assert.equal((await searchPublicContent(parseSearchParams(new URLSearchParams("q=Collectionworkflowtest")))).pagination.total, 0);
    await db.collection("photographygalleries").updateOne({ slug: "qa-fixture-2-0" }, { $unset: { photoSchemaVersion: "" }, $set: { version: 0, images: [{ url: "https://i.ibb.co/test/legacy.jpg", alt: "Legacy photo", caption: "Preserved caption" }] } });
    const run = (args: string[]) => spawnSync(process.execPath, ["--import", "tsx", "scripts/setup-search-photography.ts", ...args], { encoding: "utf8", env: process.env, timeout: 30000 });
    assert.equal(run([]).status, 0); assert.equal((await db.collection("photographygalleries").findOne({ slug: "qa-fixture-2-0" }))?.images?.length, 1);
    assert.equal(run(["--apply", "--replace-text-indexes"]).status, 0); const migrated = await db.collection("photographygalleries").findOne({ slug: "qa-fixture-2-0" }); assert.equal(migrated?.gallery.length, 3); assert.equal(migrated?.images, undefined); assert.equal(migrated?.gallery[2].caption, "Preserved caption");
    const rerun = run(["--apply", "--replace-text-indexes"]); assert.equal(rerun.status, 0); assert.match(rerun.stdout, /photographygalleries: 0 records need backfill/);
    assert.equal(run(["--rollback", "--apply"]).status, 0); assert.equal((await db.collection("photographygalleries").findOne({ slug: "qa-fixture-2-0" }))?.images.length, 1);
    assert.equal(testCollectionNames.length, 4);
  } finally {
    // Only the database created above is disposable. Never drop the configured application database.
    if (mongoose.connection.db?.databaseName === database && /^nahidestes_qa_search_\d+$/.test(database)) await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect(); global.mongooseCache = { conn: null, promise: null };
    if (previousUri === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previousUri;
  }
});
