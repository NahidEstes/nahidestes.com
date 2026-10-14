import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { prepareSearchFixtures, testImage } from "./search-fixtures";
import { isolatedBuild } from "./isolated-build";

// Requires npm run build. All credentials and records are generated only in a
// disposable local test database; this never connects to the configured database.
test("authenticated collection API create/edit/preview/publish/trash and editor permissions", { timeout: 180000 }, async () => {
  const database = `nahidestes_qa_search_http_${Date.now()}`;
  const uri = `mongodb://127.0.0.1:27017/${database}`;
  let child: ChildProcess | undefined;
  let runtime: Awaited<ReturnType<typeof isolatedBuild>> | undefined;
  try {
    await mongoose.connect(uri, { autoIndex: false, serverSelectionTimeoutMS: 5000 });
    const db = mongoose.connection.db!;
    await prepareSearchFixtures(db);
    const password = randomUUID();
    await db.collection("users").insertMany(await Promise.all(["admin", "editor"].map(async (role) => ({ name: "QA test account", email: `qa-${role}@example.test`, role, passwordHash: await bcrypt.hash(password, 12) }))));
    const probe = createServer(); await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
    const address = probe.address(); assert.ok(address && typeof address === "object"); const port = address.port;
    await new Promise<void>((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
    const base = `http://127.0.0.1:${port}`; const secret = randomUUID();
    runtime = await isolatedBuild();
    child = spawn(process.execPath, [runtime.executable, "start", runtime.directory, "--hostname", "127.0.0.1", "--port", String(port)], { cwd: runtime.directory, env: { ...process.env, MONGODB_URI: uri, AUTH_SECRET: secret, NEXTAUTH_SECRET: secret, NEXTAUTH_URL: base }, stdio: "ignore", windowsHide: true });
    let ready = false;
    for (let attempt = 0; attempt < 80; attempt++) {
      if (child.exitCode !== null) throw new Error("Isolated server exited; run npm run build before this test.");
      try { ready = (await fetch(`${base}/api/auth/csrf`, { signal: AbortSignal.timeout(1000) })).ok; } catch { /* Wait for local server startup. */ }
      if (ready) break; await delay(250);
    }
    assert.ok(ready, "Isolated production server must become ready.");
    const cookiesFrom = (response: Response) => response.headers.getSetCookie().map((value) => value.split(";")[0]);
    const login = async (role: "admin" | "editor") => {
      const csrf = await fetch(`${base}/api/auth/csrf`); const csrfCookies = cookiesFrom(csrf); const token = (await csrf.json()).csrfToken;
      const auth = await fetch(`${base}/api/auth/callback/credentials`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", cookie: csrfCookies.join("; ") }, body: new URLSearchParams({ csrfToken: token, email: `qa-${role}@example.test`, password, callbackUrl: `${base}/admin`, json: "true" }), redirect: "manual" });
      const cookies = [...csrfCookies, ...cookiesFrom(auth)].join("; ");
      const session = await (await fetch(`${base}/api/auth/session`, { headers: { cookie: cookies } })).json();
      assert.equal(session.user?.role, role); return cookies;
    };
    const admin = await login("admin"); const editor = await login("editor");
    const request = (path: string, method = "GET", body?: unknown, cookie = admin) => fetch(`${base}${path}`, { method, headers: { cookie, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
    const unavailable = async (path: string) => {
      const response = await request(path);
      // Next.js returns 200 for a streamed notFound(), 404 before streaming.
      assert.ok([200, 404].includes(response.status)); const html = await response.text();
      assert.match(html, /This path wandered off/); assert.match(html, /noindex/); assert.doesNotMatch(html, /Preserved caption/);
    };
    const post = await db.collection("posts").findOne({ slug: "qa-fixture-0-0" });
    const draftPost = await db.collection("posts").findOne({ slug: "qa-fixture-0-9" });
    const payload = { title: "Httpcollectionworkflow", slug: "qa-http-collection", excerpt: "Olddescriptiontoken collection description.", content: "", featuredImage: testImage, imageAlt: "Test collection cover", category: "Test category", tags: ["workflow"], status: "draft", publishedAt: new Date().toISOString(), gallery: [{ id: "http-first", url: testImage, alt: "First test photo", caption: "Preserved caption", order: 0 }, { id: "http-second", url: "https://i.ibb.co/test/second.jpg", alt: "Second test photo", order: 1 }], relatedArticles: [{ type: "posts", id: String(post!._id) }, { type: "posts", id: String(draftPost!._id) }] };
    assert.equal((await request("/api/admin/photography", "POST", { ...payload, status: "published" }, editor)).status, 403);
    const create = await request("/api/admin/photography", "POST", payload); assert.equal(create.status, 201); const created = (await create.json()).data;
    assert.equal(created.images, undefined);
    const endpoint = `/api/admin/photography/${created._id}`;
    assert.equal((await request("/api/admin/photography", "POST", payload)).status, 409);
    await unavailable(`/photography/${payload.slug}`);
    const preview = await request(`/admin/preview/photography/${created._id}`); assert.equal(preview.status, 200); const previewHtml = await preview.text(); assert.match(previewHtml, /Secure collection preview/); assert.match(previewHtml, /noindex/); assert.match(previewHtml, /Preserved caption/);
    const edit = await request(endpoint, "PATCH", { version: created.version, excerpt: "Newdescriptiontoken replacement description.", gallery: [{ ...payload.gallery[1], order: 0 }, { ...payload.gallery[0], order: 1 }], featuredImage: payload.gallery[1].url }); assert.equal(edit.status, 200); const edited = (await edit.json()).data;
    assert.deepEqual(edited.gallery.map((photo: { id: string }) => photo.id), ["http-second", "http-first"]); assert.equal(edited.coverImage, payload.gallery[1].url); assert.equal(edited.description, "Newdescriptiontoken replacement description."); assert.doesNotMatch(edited.searchText, /Olddescriptiontoken/);
    assert.equal((await request(endpoint, "PATCH", { version: created.version, title: "Stale update" })).status, 409);
    assert.equal((await request(endpoint, "PATCH", { gallery: [{ ...payload.gallery[0], url: "https://imgbb.com/viewer" }], version: edited.version })).status, 400);
    const publish = await request(endpoint, "PATCH", { version: edited.version, status: "published" }); assert.equal(publish.status, 200);
    const publicPage = await request(`/photography/${payload.slug}`); assert.equal(publicPage.status, 200); const publicHtml = await publicPage.text(); assert.match(publicHtml, /ImageGallery/); assert.match(publicHtml, /qa-fixture-0-0/); assert.doesNotMatch(publicHtml, /qa-fixture-0-9/);
    const found = await (await request("/api/search?q=Httpcollectionworkflow")).json(); assert.equal(found.pagination.total, 1); assert.equal(found.results[0].photoCount, 2); assert.equal("content" in found.results[0], false);
    assert.equal((await request(endpoint, "DELETE", undefined, editor)).status, 403);
    assert.equal((await request(endpoint, "DELETE")).status, 200);
    await unavailable(`/photography/${payload.slug}`); assert.equal((await (await request("/api/search?q=Httpcollectionworkflow")).json()).pagination.total, 0);
    const sitemap = await (await request("/sitemap.xml")).text(); assert.match(sitemap, /photography\/qa-fixture-2-0/); assert.doesNotMatch(sitemap, /qa-fixture-2-(9|10|11)|qa-http-collection|\/search<\/loc>/);
    const shortSuggestions = await (await request("/api/search?suggest=1&q=a")).json(); assert.equal(shortSuggestions.applied.q, "a"); assert.equal(shortSuggestions.results.length, 0);
    const ssrSearch = await (await request("/search?q=fixture")).text(); assert.match(ssrSearch, /36 results/); assert.match(ssrSearch, /noindex, follow/); assert.doesNotMatch(ssrSearch, /PRIVATE_SENTINEL/);
    assert.equal((await request("/api/upload", "POST")).status, 503);
    // Remove an index only in this disposable database to verify safe failure.
    await db.collection("posts").dropIndex("public_search_v1");
    const failedSearch = await request("/api/search?q=fixture"); assert.equal(failedSearch.status, 503); assert.match((await failedSearch.json()).error, /temporarily unavailable/);
    const failedPage = await (await request("/search?q=fixture")).text(); assert.match(failedPage, /Try again/); assert.match(failedPage, /temporarily unavailable/); assert.doesNotMatch(failedPage, /PRIVATE_SENTINEL/);
  } finally {
    if (child && child.exitCode === null) {
      const ended = new Promise<void>((resolve) => child!.once("exit", () => resolve())); child.kill(); await ended;
    }
    if (mongoose.connection.db?.databaseName === database && /^nahidestes_qa_search_http_\d+$/.test(database)) await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
    await runtime?.stop();
  }
});
