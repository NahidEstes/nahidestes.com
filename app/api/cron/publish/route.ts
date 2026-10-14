import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { runPublishingJob } from "@/lib/publishing-job";
import { diagnostic } from "@/lib/diagnostics";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || secret.startsWith("replace-")) return NextResponse.json({ error: "Scheduled publishing is not configured." }, { status: 503 });
  const actual = Buffer.from(request.headers.get("authorization") || ""); const expected = Buffer.from(`Bearer ${secret}`);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try { const result = await runPublishingJob("cron", revalidatePath); return NextResponse.json(result, { status: result.busy ? 409 : 200, headers: { "Cache-Control": "no-store" } }); }
  catch { diagnostic("PUBLISH_JOB_FAILED"); return NextResponse.json({ error: "Publishing could not be completed. Check the admin job status and retry." }, { status: 503 }); }
}
