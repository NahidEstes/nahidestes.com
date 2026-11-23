import sharp from "sharp";

export const maxImageBytes = 3 * 1024 * 1024;
export class ImageUploadError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export async function boundedUploadBody(request: Request) {
  const limit = maxImageBytes + 64 * 1024;
  if (Number(request.headers.get("content-length")) > limit) throw new ImageUploadError("Choose an image smaller than 3 MB.", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new ImageUploadError("Choose an image to upload.");
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const chunk = await reader.read(); if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > limit) { await reader.cancel(); throw new ImageUploadError("Choose an image smaller than 3 MB.", 413); }
      chunks.push(chunk.value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}
export async function prepareUploadedImage(file: File) {
  const formats: Record<string, string> = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" };
  if (!formats[file.type]) throw new ImageUploadError("Choose a JPG, PNG or WebP photo.");
  if (!file.size || file.size > maxImageBytes) throw new ImageUploadError("Choose an image smaller than 3 MB.", 413);
  try {
    const source = Buffer.from(await file.arrayBuffer());
    const pipeline = sharp(source, { limitInputPixels: 24_000_000, failOn: "error" });
    const metadata = await pipeline.metadata();
    if (metadata.format !== formats[file.type] || (metadata.pages || 1) > 1) throw new ImageUploadError("Choose a still JPG, PNG or WebP photo.");
    const { data, info } = await pipeline.rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
    if (data.length > maxImageBytes) throw new ImageUploadError("This image is too large. Try a smaller photo.", 413);
    const name = file.name.replace(/[^\p{L}\p{N} ._()-]/gu, "").slice(0, 180).trim() || "Uploaded photo";
    return { name, data, contentType: "image/webp", width: info.width, height: info.height, bytes: data.length };
  } catch (error) {
    if (error instanceof ImageUploadError) throw error;
    throw new ImageUploadError("This image could not be read. Try another JPG, PNG or WebP photo.");
  }
}
