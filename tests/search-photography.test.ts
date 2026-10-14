import assert from "node:assert/strict";
import test from "node:test";
import { normalizeCollectionPhotos, optionalCollectionDate, photoAsCover } from "../lib/photography-core";
import { compareSearchResults, escapeSearchRegex, parseSearchParams, plainText, searchableFields, searchHref, titleRank, toSearchResult } from "../lib/search-core";
import { photographyPatchSchema } from "../lib/validation";
import { isAllowedImageUrl } from "../lib/images";
test("search input is normalized, bounded and ignores irrelevant type filters", () => {
  const state = parseSearchParams(new URLSearchParams("q=++tea+++culture+&type=projects&location=Hidden&technology=React&page=2"));
  assert.equal(state.q, "tea culture"); assert.equal(state.location, ""); assert.equal(state.technology, "React");
  for (const params of ["page=0", "page=51", "limit=999", "type=users", "q=tea&q=culture", `q=${"x".repeat(121)}`]) assert.throws(() => parseSearchParams(new URLSearchParams(params)));
  assert.equal(escapeSearchRegex("a.*(b)"), "a\\.\\*\\(b\\)");
  const url = new URL(searchHref(state, { type: "photography", page: 1 }), "http://localhost"); assert.equal(url.searchParams.get("page"), null); assert.equal(url.searchParams.get("technology"), null);
});
test("plain search excludes HTML and ranking gives title priority independent of collection", () => {
  assert.equal(plainText("<p>Tea &amp; culture</p><script>private</script>"), "Tea & culture");
  assert.equal(searchableFields({ title: "Tea", excerpt: "<p>Culture</p>", content: "secret body" }).searchText, "Tea Culture");
  assert.equal(titleRank("Tea culture", "Tea culture"), 4); assert.equal(titleRank("A tea culture story", "tea culture"), 3); assert.equal(titleRank("Tea", "tea culture"), 2); assert.equal(titleRank("Another story", "tea"), 1);
});
test("public search serialization is an allowlist, not a document spread", () => {
  const result = toSearchResult("posts", { _id: "abc", title: "Tea", slug: "tea", excerpt: "Public excerpt", status: "draft", content: "private", author: "private", email: "private", version: 10, imageAlt: "Tea image" }, "tea");
  assert.equal(result.url, "/journal/tea"); assert.equal("email" in result, false); assert.equal("content" in result, false); assert.equal("status" in result, false); assert.equal("author" in result, false);
});
test("legacy photo arrays merge without losing captions, cover choice or stable identities", () => {
  const record = { gallery: [{ url: "https://i.ibb.co/a/one.jpg", alt: "Canonical alt" }], images: [{ url: "https://i.ibb.co/a/one.jpg", caption: "Legacy caption" }, { url: "https://i.ibb.co/a/two.jpg", alt: "Second photo" }] };
  const before = structuredClone(record); const first = normalizeCollectionPhotos(record); assert.equal(first.length, 2); assert.equal(first[0].caption, "Legacy caption"); assert.equal(first[0].alt, "Canonical alt"); assert.deepEqual(first, normalizeCollectionPhotos(record)); assert.deepEqual(record, before);
  assert.deepEqual(normalizeCollectionPhotos({ photoSchemaVersion: 1, gallery: [], images: record.images }), []);
  const changed = { ...first[0], url: "https://i.ibb.co/a/changed.jpg" }; assert.equal(normalizeCollectionPhotos({ photoSchemaVersion: 1, gallery: [changed] })[0].id, first[0].id); assert.equal(photoAsCover(changed).featuredImage, changed.url);
  assert.equal(optionalCollectionDate("not a date"), undefined); assert.equal(normalizeCollectionPhotos({ gallery: [{ ...changed, width: -1, source: "javascript:alert(1)" }] })[0].width, undefined); assert.equal(normalizeCollectionPhotos({ gallery: [{ ...changed, source: "javascript:alert(1)" }] })[0].source, undefined);
});
test("photo metadata is optional but IDs, host policy, dimensions and references are validated", () => {
  const photo = { id: "stable-photo", url: "https://i.ibb.co/a/one.jpg", alt: "A test image", order: 0 };
  assert.equal(photographyPatchSchema.safeParse({ content: "", gallery: [photo], relatedArticles: [{ type: "posts", id: "a".repeat(24) }], capturedAt: null }).success, true);
  for (const url of ["http://i.ibb.co/a.jpg", "https://ibb.co/viewer", "https://imgbb.com/", "https://evil.test/photo.jpg", "https://i.ibb.co/a.jpg?token=secret"]) { assert.equal(isAllowedImageUrl(url), false); assert.equal(photographyPatchSchema.safeParse({ gallery: [{ ...photo, url }] }).success, false); assert.equal(photographyPatchSchema.safeParse({ gallery: [{ url, alt: photo.alt }] }).success, false); assert.equal(photographyPatchSchema.safeParse({ featuredImage: url }).success, false); }
  assert.equal(photographyPatchSchema.safeParse({ gallery: [{ ...photo, width: -1 }] }).success, false);
  assert.equal(photographyPatchSchema.safeParse({ relatedArticles: [{ type: "users", id: "a".repeat(24) }] }).success, false);
});
test("bounded per-source prefixes produce the same global pages as a full merge", () => {
  const groups = Array.from({ length: 4 }, (_, group) => Array.from({ length: 40 }, (_, i) => ({ ...toSearchResult("posts", { _id: `${group}-${i}`, title: "Test", slug: "test", publishedAt: new Date(2025, 0, i + group).toISOString() }, "test"), rank: i % 4 })));
  const compare = compareSearchResults("relevance"); const sorted = groups.map((g) => g.sort(compare)); const full = sorted.flat().sort(compare);
  for (const page of [1, 2, 3]) { const take = page * 12; const merged = sorted.flatMap((g) => g.slice(0, take)).sort(compare).slice(take - 12, take); assert.deepEqual(merged, full.slice(take - 12, take)); }
});
