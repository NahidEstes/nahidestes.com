import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { defaultHomepageConfig } from "../lib/homepage-config";
import { startSiteFixture } from "./site-http-fixture";

test("homepage editor persists photos, choices, ordering and private previews through authenticated HTTP", { timeout: 180_000 }, async (t) => {
  const fixture = await startSiteFixture();
  const { request, base, admin, editor } = fixture;
  const config = structuredClone(defaultHomepageConfig);
  try {
    await t.test("media and content tools enforce admin authentication", async () => {
      for (const path of ["/api/admin/media", "/api/admin/homepage-preview-data", "/api/admin/homepage-content?type=projects"]) {
        assert.equal((await request(path, "GET", undefined, "")).status, 401);
        assert.equal((await request(path, "GET", undefined, editor)).status, 403);
      }
      assert.equal((await request("/api/upload", "POST", undefined, "")).status, 401);
      assert.equal((await request("/api/upload", "POST", undefined, editor)).status, 403);
      assert.equal((await request("/api/upload", "POST", undefined, admin, { origin: "https://untrusted.example" })).status, 403);
    });
    await t.test("an uploaded photo survives retrieval and appears in the media library", async () => {
      const source = await sharp({ create: { width: 2800, height: 1700, channels: 3, background: "#b8964e" } }).jpeg().toBuffer();
      const form = new FormData(); form.set("file", new File([source], "Homepage QA cover.jpg", { type: "image/jpeg" }));
      const response = await fetch(`${base}/api/upload`, { method: "POST", headers: { cookie: admin, origin: base }, body: form });
      assert.equal(response.status, 201, await response.clone().text());
      const photo = (await response.json()).data;
      assert.equal(photo.width, 2400); assert.equal(photo.height > 0, true); assert.equal(photo.url, `/media/${photo.id}`);
      const publicPhoto = await fetch(`${base}${photo.url}`);
      assert.equal(publicPhoto.status, 200); assert.equal(publicPhoto.headers.get("content-type"), "image/webp");
      const image = await publicPhoto.arrayBuffer(); assert.equal((await sharp(Buffer.from(image)).metadata()).format, "webp");
      assert.equal((await fetch(`${base}${photo.url}`, { headers: { "if-none-match": publicPhoto.headers.get("etag")! } })).status, 304);
      const library = (await (await request("/api/admin/media?q=Homepage%20QA")).json()).data;
      assert.equal(library.items[0].id, photo.id); assert.equal(JSON.stringify(library).includes("createdBy"), false); assert.equal(JSON.stringify(library).includes('"data"'), false);
      config.heroImage = photo.url; config.heroAlt = "Temporary gold test cover";
      assert.equal((await request("/api/admin/site-config/homepage", "PUT", config)).status, 200);
      const saved = (await (await request("/api/admin/site-config/homepage")).json()).data;
      assert.equal(saved.heroImage, photo.url);
      const html = await (await fetch(base)).text(); assert.ok(html.includes(photo.url) || html.includes(encodeURIComponent(photo.url)));
    });
    await t.test("invalid image bytes and missing managed photos are rejected without changing settings", async () => {
      const form = new FormData(); form.set("file", new File(["not an image"], "broken.jpg", { type: "image/jpeg" }));
      assert.equal((await fetch(`${base}/api/upload`, { method: "POST", headers: { cookie: admin }, body: form })).status, 400);
      const result = await request("/api/admin/site-config/homepage", "PUT", { ...config, heroImage: "/media/507f1f77bcf86cd799439011" });
      assert.equal(result.status, 400); assert.ok((await result.json()).error.fieldErrors.heroImage);
      assert.equal((await (await request("/api/admin/site-config/homepage")).json()).data.heroImage, config.heroImage);
    });
    await t.test("published cards resolve across searches, retain manual order and can switch to automatic", async () => {
      const result = await request("/api/admin/homepage-content?type=projects"); assert.equal(result.status, 200);
      const choices = (await result.json()).data.choices; assert.ok(choices.length >= 2);
      const selected = [choices[1], choices[0]];
      const query = `/api/admin/homepage-content?type=projects&q=nomatchingtitle&ids=${selected.map((item) => item.id).join(",")}`;
      const resolved = (await (await request(query)).json()).data; assert.equal(resolved.choices.length, 0); assert.equal(resolved.selected.length, 2);
      config.sections.work = { ...config.sections.work, selectionMode: "manual", references: selected.map((item) => ({ type: "projects", id: item.id })) };
      assert.equal((await request("/api/admin/site-config/homepage", "PUT", config)).status, 200);
      const saved = (await (await request("/api/admin/site-config/homepage")).json()).data;
      assert.deepEqual(saved.sections.work.references.map((ref: { id: string }) => ref.id), selected.map((item) => item.id));
      const html = await (await fetch(base)).text();
      assert.ok(html.indexOf(`href="/work/${selected[0].slug}"`) < html.indexOf(`href="/work/${selected[1].slug}"`));
      config.sections.work.selectionMode = "automatic";
      assert.equal((await request("/api/admin/site-config/homepage", "PUT", config)).status, 200);
      assert.equal((await (await request("/api/admin/site-config/homepage")).json()).data.sections.work.references.length, 2);
      const previewData = await request("/api/admin/homepage-preview-data"); assert.equal(previewData.status, 200);
      assert.ok((await previewData.json()).data.selected.length >= 2);
    });
    await t.test("full-page preview remains private and separate from the live save", async () => {
      const draft = { ...config, headline: "Private homepage editor preview only" };
      assert.equal((await request("/api/admin/site-config/homepage", "POST", draft)).status, 200);
      assert.ok((await (await request("/admin/homepage-preview")).text()).includes(draft.headline));
      assert.equal((await (await fetch(base)).text()).includes(draft.headline), false);
      assert.ok([307, 308].includes((await request("/admin/homepage-preview", "GET", undefined, "")).status));
      assert.equal((await request("/api/admin/site-config/homepage", "PUT", { ...config, primaryHref: "" })).status, 400);
      assert.equal((await (await request("/api/admin/site-config/homepage")).json()).data.primaryHref, config.primaryHref);
    });
  } finally { await fixture.stop(); }
});
