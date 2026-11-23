import assert from "node:assert/strict";
import test from "node:test";
import { access } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { workProjects, mergeWorkProjects } from "../lib/work-projects";
import { isAllowedImageUrl, isBundledWorkImageUrl } from "../lib/images";
import { projectCreateSchema } from "../lib/validation";
import { getItem, getItems } from "../lib/data";
import { parseSearchParams } from "../lib/search-core";
import { searchWorkItems } from "../lib/work-search";
import { getWorkStory } from "../lib/work-story";

test("an editor's draft or trashed entry cannot reappear from the bundled catalogue", () => {
  const original = structuredClone(workProjects[0]);
  assert.equal(mergeWorkProjects([{ ...original, status: "draft" }]).some((item) => item.slug === original.slug), false);
  assert.equal(mergeWorkProjects([{ ...original, deletedAt: "2026-10-30T10:00:00Z" }]).some((item) => item.slug === original.slug), false);
  const edited = mergeWorkProjects([{ ...original, title: "Edited project", excerpt: "An editor's updated description" }]);
  assert.equal(edited.filter((item) => item.slug === original.slug).length, 1);
  assert.equal(edited.find((item) => item.slug === original.slug)?.title, "Edited project");
  assert.equal(workProjects[0].title, "Dune & Grills");
  const renamed = mergeWorkProjects([{ ...original, slug: "renamed-restaurant", publishedSlugs: [original.slug] }]);
  assert.equal(renamed.some((item) => item.slug === original.slug), false);
  assert.equal(renamed.some((item) => item.slug === "renamed-restaurant"), true);
});

test("authored projects render without database configuration and share the same detail and filter data", async () => {
  const previous = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;
  try {
    assert.deepEqual((await getItems("projects")).map((item) => item.slug), workProjects.map((item) => item.slug));
    assert.equal((await getItem("projects", "homely"))?.title, "Homely");
    assert.equal((await getItems("projects", { category: "Mobile App" }))[0]?.slug, "steady-routine-app");
    assert.equal((await getItems("projects", { page: 2, limit: 2 }))[0]?.slug, "grocery-ecommerce");
    assert.equal(await getItem("projects", "does-not-exist"), null);
  } finally {
    if (previous === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous;
  }
});

test("portfolio assets exist, are correctly dimensioned and remain editable through the content schema", async () => {
  for (const item of workProjects) {
    assert.equal(projectCreateSchema.safeParse(item).success, true, item.slug);
    await access(path.join(process.cwd(), "public", item.featuredImage));
    for (const photo of item.gallery || []) {
      assert.equal(isAllowedImageUrl(photo.url), true);
      const meta = await sharp(path.join(process.cwd(), "public", photo.url)).metadata();
      assert.equal(meta.width, photo.width, photo.url);
      assert.equal(meta.height, photo.height, photo.url);
    }
  }
});

test("local image access is limited to known portfolio assets", () => {
  for (const unsafe of ["//evil.test/image.webp", "/images/work/../private.webp", "/images/work/unknown.webp", "/images/work/homely-cover.webp?x=1", "/api/admin/image", "file:///private.png"]) {
    assert.equal(isBundledWorkImageUrl(unsafe), false);
    assert.equal(isAllowedImageUrl(unsafe), false);
  }
});

test("project search finds bundled entries and respects technology, visibility and category", () => {
  const query = parseSearchParams(new URLSearchParams("q=homely&type=projects"));
  const results = searchWorkItems(workProjects, query);
  assert.equal(results.length, 1);
  assert.equal(results[0].url, "/work/homely");
  assert.equal(results[0].image, "/images/work/homely-cover.webp");
  assert.equal(searchWorkItems([{ ...workProjects[1], status: "draft" }], query).length, 0);
  assert.equal(searchWorkItems(workProjects, { ...query, technology: "MongoDB" }).length, 0);
  assert.equal(searchWorkItems(workProjects, { ...query, category: "Ecommerce" }).length, 0);
});

test("each story uses its own workflow and preserves editor-authored decisions", () => {
  const stories = workProjects.map(getWorkStory);
  assert.equal(new Set(stories.map((story) => story.steps.map((step) => step.title).join(" / "))).size, 4);
  for (const story of stories) assert.equal(story.decisions.length, 3);
  const edited = getWorkStory({ ...workProjects[0], title: "Updated project title", caseStudy: { role: "Updated role", decisions: "A single editor-authored decision." } });
  assert.equal(edited.name, "Updated project title");
  assert.equal(edited.roleSummary, "Updated role");
  assert.deepEqual(edited.decisions, [{ title: "Design decisions", text: "A single editor-authored decision." }]);
  const revised = getWorkStory({ ...workProjects[0], caseStudy: { decisions: "First new decision.\nSecond new decision.\nThird new decision." } });
  assert.deepEqual(revised.decisions.map((decision) => decision.title), ["Decision 01", "Decision 02", "Decision 03"]);
  const custom = getWorkStory({ ...workProjects[0], slug: "custom-project", title: "New project", caseStudy: {} });
  assert.equal(custom.name, "New project");
  assert.deepEqual(custom.steps, []);
  assert.deepEqual(custom.decisions, []);
});
