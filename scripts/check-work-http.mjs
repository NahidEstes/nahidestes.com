import assert from "node:assert/strict";

const base = process.argv[2] || "http://localhost:3100";
const slugs = ["dune-and-grills", "homely", "grocery-ecommerce", "steady-routine-app"];
const index = await fetch(`${base}/work`);
assert.equal(index.status, 200);
const listing = await index.text();
for (const slug of slugs) assert.ok(listing.includes(`/work/${slug}`), slug);
assert.ok(!listing.includes("Next →"), "No unnecessary pagination for four projects");
for (const slug of slugs) {
  const response = await fetch(`${base}/work/${slug}`);
  assert.equal(response.status, 200, slug);
  const html = await response.text();
  assert.ok(html.includes("My role"), slug);
  assert.ok(html.includes("Behind"), slug);
  for (const section of ["overview", "challenge", "solution", "decisions", "screens", "learnings"]) {
    assert.ok(html.includes(`id="${section}"`), `${slug}: ${section} exists`);
    assert.ok(html.includes(`href="#${section}"`), `${slug}: ${section} navigation exists`);
  }
  assert.ok(html.includes("Product workflow"), slug);
  assert.ok(html.includes("Next project"), slug);
  assert.ok(html.includes("A closer look"), slug);
  assert.ok(html.includes(`https://nahidestes.com/work/${slug}`), slug);
  assert.ok(html.includes('"@type":"CreativeWork"'), slug);
  const assets = [...new Set(html.match(/\/images\/work\/[a-z-]+\.webp/g))];
  assert.ok(assets.length >= 2, `${slug} includes cover and gallery assets`);
  for (const asset of assets) assert.equal((await fetch(`${base}${asset}`)).status, 200, asset);
  console.log(`PASS ${slug}: case study, metadata and ${assets.length} linked assets`);
}
const missing = await fetch(`${base}/work/unknown-project`);
const missingHtml = await missing.text();
// Next returns 200 after a streamed response starts; the not-found boundary
// still supplies noindex and its 404 marker (see bundled not-found docs).
assert.ok(missing.status === 404 || missing.status === 200 && missingHtml.includes("NEXT_HTTP_ERROR_FALLBACK;404"));
assert.ok(missingHtml.includes('name="robots" content="noindex"'));
console.log("PASS work listing and missing-project not-found/noindex boundary");
