import { apiError, apiSuccess, guardAdmin, requireAdminActor } from "@/lib/admin/api";
import { connectDB } from "@/lib/db";
import { MediaAsset } from "@/models/MediaAsset";
import { boundedUploadBody, ImageUploadError, prepareUploadedImage } from "@/lib/media-upload";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const POST = guardAdmin(async (request: Request) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  if (!rateLimit(`media:${auth.actor.id}`, 30, 600_000)) return apiError(429, "UPLOAD_LIMIT", "Please wait a few minutes before uploading more photos.");
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) return apiError(400, "INVALID_UPLOAD", "Choose a photo to upload.");
  try {
    const body = await boundedUploadBody(request);
    const form = await new Response(new Uint8Array(body), { headers: { "content-type": request.headers.get("content-type")! } }).formData();
    const file = form.get("file");
    if (!(file instanceof File)) return apiError(400, "INVALID_UPLOAD", "Choose a photo to upload.");
    const image = await prepareUploadedImage(file);
    if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Photo storage is unavailable. Please try again.");
    const saved = await MediaAsset.create({ ...image, createdBy: auth.actor.id });
    return apiSuccess({ id: String(saved._id), url: `/media/${saved._id}`, name: image.name, width: image.width, height: image.height, bytes: image.bytes }, 201);
  } catch (error) {
    if (error instanceof ImageUploadError) return apiError(error.status, "INVALID_IMAGE", error.message);
    throw error;
  }
});
