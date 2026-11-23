import { connectDB } from "@/lib/db";
import { MediaAsset } from "@/models/MediaAsset";

export const runtime = "nodejs";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/.test(id)) return new Response("Photo not found.", { status: 404 });
  try {
    if (!await connectDB()) return new Response("Photo temporarily unavailable.", { status: 503 });
    const asset = await MediaAsset.findById(id).select("+data");
    if (!asset) return new Response("Photo not found.", { status: 404 });
    const headers = { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", ETag: `"${id}"` };
    if (request.headers.get("if-none-match") === headers.ETag) return new Response(null, { status: 304, headers });
    return new Response(new Uint8Array(asset.data), { headers });
  } catch { return new Response("Photo temporarily unavailable.", { status: 503 }); }
}
