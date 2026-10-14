import { z } from "zod";
import { apiError, apiSuccess, requireAdminActor } from "@/lib/admin/api";
import { connectDB } from "@/lib/db";
import { ContactMessage } from "@/models/ContactMessage";
import { diagnostic } from "@/lib/diagnostics";
const querySchema = z.object({ q: z.string().trim().max(120).default(""), status: z.enum(["all", "unread", "read", "archived"]).default("all"), page: z.coerce.number().int().min(1).max(1000).default(1), limit: z.coerce.number().int().min(1).max(50).default(20) });
export async function GET(request: Request) {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return apiError(400, "INVALID_QUERY", "Invalid inbox filters.");
  try {
    if (!await connectDB()) return apiError(503, "DATABASE_UNAVAILABLE", "Messages are temporarily unavailable.");
    const { q, status, page, limit } = parsed.data; const filter: Record<string, unknown> = {};
    if (status !== "all") filter.status = status;
    if (q) filter.$or = ["name", "email", "subject", "message"].map((field) => ({ [field]: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }));
    const [items, total, unread] = await Promise.all([ContactMessage.find(filter).select("name email subject status createdAt inquiryType projectType").sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).maxTimeMS(5000).lean(), ContactMessage.countDocuments(filter).maxTimeMS(5000), ContactMessage.countDocuments({ status: "unread" }).maxTimeMS(5000)]);
    return apiSuccess({ items, unread, page, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
  } catch { diagnostic("ADMIN_REQUEST_FAILED"); return apiError(503, "INBOX_UNAVAILABLE", "Messages could not be loaded. Please retry."); }
}
