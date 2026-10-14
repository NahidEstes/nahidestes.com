import { apiError, apiSuccess, guardAdmin, requireAdminActor, toFieldErrors } from "@/lib/admin/api";
import { changePasswordSchema } from "@/lib/password-policy";
import { allowPasswordAttempt, changeAdminPassword } from "@/lib/password-security";
export const POST = guardAdmin(async (request: Request) => {
  const auth = await requireAdminActor(["admin"]); if ("response" in auth) return auth.response;
  if (!await allowPasswordAttempt(auth.actor.id)) return apiError(429, "RATE_LIMITED", "Password changes are temporarily limited. Retry in 15 minutes.");
  let body: unknown; try { const raw = await request.text(); if (raw.length > 4096) return apiError(400, "INVALID_REQUEST", "Invalid request."); body = JSON.parse(raw); } catch { return apiError(400, "INVALID_JSON", "Invalid request."); }
  const parsed = changePasswordSchema.safeParse(body); if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "Please check the password fields.", toFieldErrors(parsed.error.issues));
  if (!await changeAdminPassword(auth.actor.id, parsed.data.currentPassword, parsed.data.newPassword)) return apiError(400, "PASSWORD_NOT_CHANGED", "The password could not be changed. Check the current password and choose a different new password.");
  return apiSuccess({ message: "Password changed. All existing sessions have been invalidated. Sign in again." });
});
