import { apiError, apiSuccess, guardAdmin, requireAdminActor, toFieldErrors } from "@/lib/admin/api";
import { connectDB } from "@/lib/db";
import { SiteSettings } from "@/models/SiteSettings";
import { serviceConfigSchema, emptyServiceConfig } from "@/lib/site-config-schema";
import { homepageConfigSchema, defaultHomepageConfig, type HomepageConfig } from "@/lib/homepage-config";
import { checkHomepageAssets } from "@/lib/homepage-save-check";
import { revalidatePath } from "next/cache";
type Context = { params: Promise<{ section: string }> };
export const GET = guardAdmin(async (_: Request, { params }: Context) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  const { section } = await params; if (!["services", "homepage"].includes(section)) return apiError(404, "NOT_FOUND", "Unknown settings section.");
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Settings are temporarily unavailable.");
  const doc = await SiteSettings.findOne({ key: "primary" }).lean(); return apiSuccess(section === "homepage" ? doc?.homepage || defaultHomepageConfig : doc?.services || emptyServiceConfig);
});
export const PUT = guardAdmin(async (request: Request, { params }: Context) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  const { section } = await params; if (!["services", "homepage"].includes(section)) return apiError(404, "NOT_FOUND", "Unknown settings section.");
  let body: unknown; try { body = await request.json(); } catch { return apiError(400, "INVALID_JSON", "Invalid request."); }
  const parsed = (section === "homepage" ? homepageConfigSchema : serviceConfigSchema).safeParse(body); if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "Please correct the settings.", toFieldErrors(parsed.error.issues));
  if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Settings are temporarily unavailable.");
  if (section === "homepage") { const invalid = await checkHomepageAssets(parsed.data as HomepageConfig); if (invalid) return invalid; }
  await SiteSettings.updateOne({ key: "primary" }, { $set: { [section]: parsed.data } }, { upsert: true }); revalidatePath(section === "homepage" ? "/" : "/work-with-me"); revalidatePath("/contact"); return apiSuccess(parsed.data);
});
export const POST = guardAdmin(async (request: Request, { params }: Context) => {
 const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
 if ((await params).section !== "homepage") return apiError(405, "METHOD_NOT_ALLOWED", "Preview is only available for homepage settings.");
 let body: unknown; try { body = await request.json(); } catch { return apiError(400, "INVALID_JSON", "Invalid request."); }
 const parsed = homepageConfigSchema.safeParse(body); if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "Please correct the homepage.", toFieldErrors(parsed.error.issues));
 if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Preview is unavailable.");
 const invalid = await checkHomepageAssets(parsed.data); if (invalid) return invalid;
 await SiteSettings.updateOne({ key: "primary" }, { $set: { homepageDraft: parsed.data } }, { upsert: true }); return apiSuccess(parsed.data);
});

