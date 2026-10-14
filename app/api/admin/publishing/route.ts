import { apiError, apiSuccess, guardAdmin, requireAdminActor } from "@/lib/admin/api";
import { connectDB } from "@/lib/db";
import { publishingStatus, runPublishingJob } from "@/lib/publishing-job";
import { revalidatePath } from "next/cache";
export const maxDuration = 60;
export const GET = guardAdmin(async () => { const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response; if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Job status is unavailable."); return apiSuccess(await publishingStatus()); });
export const POST = guardAdmin(async () => { const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response; const result = await runPublishingJob("manual", revalidatePath); return result.busy ? apiError(409, "JOB_RUNNING", "Publishing is already running. Wait, then refresh.") : apiSuccess(result.summary); });
