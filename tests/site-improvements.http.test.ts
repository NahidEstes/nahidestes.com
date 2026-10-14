import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { startSiteFixture } from "./site-http-fixture";
import { defaultHomepageConfig } from "../lib/homepage-config";
import { testImage } from "./search-fixtures";
test("site improvements through real authenticated production HTTP routes, isolated data only", { timeout: 180000 }, async (t) => {
  const fixture = await startSiteFixture(); const { db, request, editor } = fixture;
  try {
    const post = (await db.collection("posts").findOne({ slug: "qa-fixture-0-0" }))!; const draft = (await db.collection("posts").findOne({ slug: "qa-fixture-0-9" }))!;
    await t.test("new admin endpoints reject anonymous visitors, editors and foreign mutation origins", async () => {
      for (const path of ["/api/admin/inbox", "/api/admin/settings", "/api/admin/site-config/homepage", "/api/admin/site-config/services", "/api/admin/content-health", "/api/admin/curated", "/api/admin/redirects", "/api/admin/publishing"]) { assert.equal((await request(path, "GET", undefined, "")).status, 401); assert.equal((await request(path, "GET", undefined, editor)).status, 403); }
      assert.equal((await request("/api/admin/password", "POST", {}, editor)).status, 403);
      assert.equal((await request("/api/admin/site-config/homepage", "PUT", defaultHomepageConfig, fixture.admin, { origin: "https://untrusted.example" })).status, 403);
    });
    await t.test("inquiries persist optional fields and inbox pagination, notes, status and delete work", async () => {
      const inquiry = { name: "Disposable sender", email: "sender@example.test", subject: "QA project inquiry", message: "A disposable enquiry for HTTP verification.", inquiryType: "project", projectType: "QA website", budgetRange: "To discuss", timeline: "Next month" };
      assert.equal((await request("/api/contact", "POST", inquiry, "")).status, 200);
      const list = (await (await request("/api/admin/inbox?q=QA%20website&status=unread&limit=1")).json()).data;
      // Search is intentionally name/email/subject/message, not arbitrary fields.
      assert.equal(list.items.length, 0);
      const inbox = (await (await request("/api/admin/inbox?q=project&status=unread&limit=1")).json()).data; assert.equal(inbox.items.length, 1); assert.equal(inbox.unread, 1);
      const id = inbox.items[0]._id; const details = (await (await request(`/api/admin/messages/${id}`)).json()).data; assert.equal(details.budgetRange, inquiry.budgetRange); assert.equal(details.timeline, inquiry.timeline); assert.equal(details.projectType, inquiry.projectType);
      assert.equal((await request(`/api/admin/messages/${id}`, "PATCH", { status: "archived", internalNote: "Private QA note" })).status, 200);
      const archived = (await (await request("/api/admin/inbox?status=archived")).json()).data; assert.equal(archived.items.length, 1);
      assert.equal((await request(`/api/admin/messages/${id}`, "PATCH", { status: "unread" })).status, 200);
      assert.equal((await request(`/api/admin/messages/${id}`, "DELETE")).status, 200); assert.equal(await db.collection("contactmessages").countDocuments(), 0);
    });
    await t.test("saved resolver accepts legacy IDs and excludes unavailable private stories", async () => {
      const response = await request("/api/saved", "POST", { refs: [String(post._id), { type: "posts", id: String(draft._id) }, { type: "places", slug: "missing-story" }] }, ""); assert.equal(response.status, 200); const data = await response.json(); assert.equal(data.items.length, 1); assert.equal(data.unavailable, 2); assert.doesNotMatch(JSON.stringify(data), /PRIVATE_SENTINEL|content|moderationNote/);
      assert.equal((await request("/api/saved", "POST", { refs: Array.from({ length: 101 }, () => "story") }, "")).status, 400);
      assert.match(await (await request("/saved")).text(), /noindex, nofollow/);
    });
    await t.test("saved settings feed header/footer/contact, services are configurable and preview is private", async () => {
      const contact = await (await request("/contact")).text(); assert.match(contact, /qa-contact@example.test/); assert.doesNotMatch(contact, /Available Worldwide|href="#"/);
      assert.match(contact, /QA editorial tagline/);
      const services = { heading: "QA collaboration", introduction: "Configured QA service content.", clientTypes: ["QA teams"], projectTypes: ["QA website"], availability: "", contactLabel: "Discuss a project", services: [{ title: "QA service", description: "Configured service description.", deliverables: ["QA handoff"] }], process: ["QA planning"] };
      assert.equal((await request("/api/admin/site-config/services", "PUT", services)).status, 200); assert.match(await (await request("/work-with-me")).text(), /QA service/);
      const home = structuredClone(defaultHomepageConfig); home.headline = `Private QA homepage preview ${randomUUID()}`;
      assert.equal((await request("/api/admin/site-config/homepage", "POST", home)).status, 200);
      assert.ok((await (await request("/admin/homepage-preview")).text()).includes(home.headline)); assert.equal((await (await request("/")).text()).includes(home.headline), false);
      assert.ok([307, 308].includes((await request("/admin/homepage-preview", "GET", undefined, "")).status));
      assert.equal((await request("/api/admin/site-config/homepage", "PUT", home)).status, 200); assert.ok((await (await request("/")).text()).includes(home.headline));
    });
    await t.test("older project fields and optional case-study sections render without invented outcomes", async () => {
      await db.collection("projects").updateOne({ slug: "qa-fixture-3-0" }, { $set: { year: 2025, technologies: ["TypeScript"], caseStudy: { role: "QA developer", problem: "A configured test problem." }, projectUrl: "https://example.com/", repositoryUrl: "https://github.com/", gallery: [{ url: testImage, alt: "QA gallery landscape", caption: "QA screenshot caption", width: 1400, height: 900 }, { url: "https://unsupported.example.test/private.png", alt: "Unsupported legacy gallery entry" }] } });
      const page = await (await request("/work/qa-fixture-3-0")).text(); assert.match(page, /QA developer/); assert.match(page, /2025/); assert.match(page, /TypeScript/); assert.doesNotMatch(page, /<h2[^>]*>Outcome/);
      assert.match(page, /lightbox-trigger preserve-aspect/); assert.match(page, /aspect-ratio:1400 \/ 900/); assert.match(page, /QA screenshot caption/); assert.doesNotMatch(page, /Enlarge image: Unsupported legacy gallery entry/);
      assert.equal((await request("/work/qa-fixture-3-1")).status, 200);
    });
    await t.test("curated publishing, canonical redirects, loop protection and reserved slug detection work", async () => {
      const data = { kind: "topics", title: "QA curated topic", slug: "qa-topic", status: "published", introduction: "A meaningful, explicitly configured QA editorial introduction covering this temporary test selection of public stories.", references: [{ type: "posts", id: String(post._id) }, { type: "posts", id: String(draft._id) }] };
      const created = await request("/api/admin/curated", "POST", data); assert.equal(created.status, 201); const record = (await created.json()).data;
      const page = await (await request("/topics/qa-topic")).text(); assert.match(page, /QA curated topic/); assert.doesNotMatch(page, /qa-fixture-0-9/);
      assert.equal((await request(`/api/admin/posts/${post._id}`, "PATCH", { version: post.version, slug: "qa-new-slug" })).status, 200);
      const redirect = await request("/journal/qa-fixture-0-0"); assert.equal(redirect.status, 308); assert.ok(redirect.headers.get("location")?.endsWith("/journal/qa-new-slug"));
      assert.equal((await request("/api/admin/redirects", "POST", { fromPath: "/journal/qa-another-old", toPath: "/journal/qa-fixture-0-0" })).status, 200);
      assert.ok((await request("/journal/qa-another-old")).headers.get("location")?.endsWith("/journal/qa-new-slug"));
      assert.equal((await request("/api/admin/redirects", "PATCH", { fromPath: "/journal/qa-another-old", toPath: "/journal/qa-another-old" })).status, 400);
      assert.equal((await request("/api/admin/redirects", "POST", { fromPath: "/journal/qa-unsafe", toPath: "/admin/preview/posts/id" })).status, 400);
      const payload = { title: post.title, slug: post.slug, excerpt: post.excerpt, content: post.content, featuredImage: post.featuredImage, imageAlt: post.imageAlt, category: post.category, status: "published", publishedAt: post.publishedAt.toISOString() };
      assert.equal((await request("/api/admin/posts", "POST", payload)).status, 409);
      assert.equal((await request(`/api/admin/curated/${record._id}`, "DELETE")).status, 200);
      const sitemap = await (await request("/sitemap.xml")).text(); assert.doesNotMatch(sitemap, /\/saved<|\/topics\/qa-topic<|\/journal\/qa-fixture-0-0</); assert.match(sitemap, /\/journal\/qa-new-slug</);
    });
    await t.test("cron is protected and repeated publishing never duplicates work", async () => {
      assert.equal((await request("/api/cron/publish", "GET", undefined, "")).status, 401);
      for (const name of ["posts", "placestories", "photographygalleries", "projects"]) await db.collection(name).updateMany({ status: "scheduled" }, { $set: { scheduledAt: new Date(Date.now() - 60000) } });
      const first = await request("/api/cron/publish", "GET", undefined, "", { authorization: `Bearer ${fixture.cronSecret}` }); assert.equal(first.status, 200); const result = await first.json(); assert.equal(result.summary.published, 4);
      const second = await (await request("/api/admin/publishing", "POST", {})).json(); assert.equal(second.data.published, 0);
      assert.equal((await request("/api/admin/content-health")).status, 200);
      assert.equal((await request("/api/admin/content-health", "POST", { type: "posts", id: String(post._id), url: "https://127.0.0.1/private" })).status, 400);
    });
    await t.test("password endpoint verifies current password, hashes changes and invalidates existing sessions", async () => {
      const next = randomUUID(); assert.equal((await request("/api/admin/password", "POST", { currentPassword: "incorrect-current", newPassword: next, confirmPassword: next })).status, 400);
      assert.equal((await request("/api/admin/password", "POST", { currentPassword: fixture.password, newPassword: next, confirmPassword: next })).status, 200);
      const user = await db.collection("users").findOne({ role: "admin" }); assert.ok(await bcrypt.compare(next, user!.passwordHash)); assert.equal(user!.authVersion, 1);
      assert.equal((await request("/api/admin/inbox")).status, 401); const session = await (await request("/api/auth/session")).json(); assert.equal(session, null);
    });
  } finally { await fixture.stop(); }
});
