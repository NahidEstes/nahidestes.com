import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { defaultHomepageConfig, homepageConfigSchema } from "../lib/homepage-config";
import { sectionSelection, moveFeatured, tabForHomepageField } from "../lib/homepage-editor";
import { isAllowedImageUrl, isUploadedImageUrl } from "../lib/images";
import { boundedUploadBody, maxImageBytes, prepareUploadedImage } from "../lib/media-upload";
import { POST as upload } from "../app/api/upload/route";
import { GET as media } from "../app/media/[id]/route";

test("legacy selection stays compatible; explicit automatic mode preserves manual choices", () => {
  const section = structuredClone(defaultHomepageConfig.sections.work);
  assert.equal(sectionSelection(section), "automatic");
  section.references = [{ type: "projects", id: "507f1f77bcf86cd799439011" }];
  assert.equal(sectionSelection(section), "manual");
  assert.equal(sectionSelection({ ...section, selectionMode: "automatic" }), "automatic");
  const value = structuredClone(defaultHomepageConfig); value.sections.work = { ...section, selectionMode: "automatic" };
  assert.equal(homepageConfigSchema.parse(value).sections.work.references.length, 1);
});
test("manual selection and button pairs produce actionable field paths", () => {
  const value = structuredClone(defaultHomepageConfig);
  value.sections.work = { ...value.sections.work, selectionMode: "manual" };
  value.primaryHref = "";
  const result = homepageConfigSchema.safeParse(value); assert.equal(result.success, false);
  if (!result.success) {
    const paths = result.error.issues.map((issue) => issue.path.join("."));
    assert.ok(paths.includes("sections.work.references")); assert.ok(paths.includes("primaryHref"));
    assert.equal(tabForHomepageField("sections.work.references"), "work");
  }
  value.sections.work.visible = false; value.primaryHref = "#work";
  assert.equal(homepageConfigSchema.safeParse(value).success, true);
});
test("managed photo paths are accepted without widening remote-host access", () => {
  const url = "/media/507f1f77bcf86cd799439011";
  assert.equal(isUploadedImageUrl(url), true);
  assert.equal(homepageConfigSchema.safeParse({ ...defaultHomepageConfig, heroImage: url }).success, true);
  for (const invalid of ["/media/../secret", "/media/507f1f77bcf86cd799439011?x=1", "//evil.test/photo.jpg", "https://evil.test/photo.jpg", "data:image/svg+xml,x"]) assert.equal(isAllowedImageUrl(invalid), false);
});
test("reordering preserves identities and leaves the original selection intact", () => {
  const refs = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(moveFeatured(refs, 0, 2).map((item) => item.id), ["b", "c", "a"]);
  assert.deepEqual(refs.map((item) => item.id), ["a", "b", "c"]);
  assert.equal(moveFeatured(refs, -1, 0), refs);
});
test("photo processing checks actual bytes, limits dimensions and strips metadata", async () => {
  const source = await sharp({ create: { width: 3000, height: 1800, channels: 3, background: "#ddd6c9" } }).jpeg().withMetadata({ exif: { IFD0: { Artist: "Private metadata" } } }).toBuffer();
  const image = await prepareUploadedImage(new File([source], "cover.jpg", { type: "image/jpeg" }));
  assert.equal(image.width, 2400); assert.equal(image.height, 1440);
  const metadata = await sharp(image.data).metadata();
  assert.equal(metadata.format, "webp"); assert.equal(metadata.exif, undefined);
  await assert.rejects(prepareUploadedImage(new File([source], "fake.png", { type: "image/png" })), /still JPG/);
  await assert.rejects(prepareUploadedImage(new File(["<svg/>"], "image.svg", { type: "image/svg+xml" })), /JPG/);
  await assert.rejects(prepareUploadedImage(new File([new Uint8Array(maxImageBytes + 1)], "huge.jpg", { type: "image/jpeg" })), /smaller/);
});
test("chunked multipart requests cannot exceed the upload body limit", async () => {
  const bytes = new Uint8Array(maxImageBytes + 70_000);
  await assert.rejects(boundedUploadBody(new Request("http://localhost/api/upload", { method: "POST", body: bytes })), /smaller/);
});
test("foreign-origin uploads and invalid media IDs are rejected before database access", async () => {
  assert.equal((await upload(new Request("http://localhost/api/upload", { method: "POST", headers: { origin: "https://evil.test" } }))).status, 403);
  assert.equal((await media(new Request("http://localhost/media/invalid"), { params: Promise.resolve({ id: "invalid" }) })).status, 404);
});
