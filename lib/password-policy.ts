import { z } from "zod";
export const newPasswordSchema = z.string().min(12, "Use at least 12 characters.").max(128).refine((value) => new TextEncoder().encode(value).length <= 72, "Use at most 72 UTF-8 bytes (bcrypt limit).").refine((value) => !value.startsWith("replace-with-"), "Replace the example password.");
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(256), newPassword: newPasswordSchema, confirmPassword: z.string().max(128) }).strict().superRefine((value, ctx) => {
  if (value.newPassword !== value.confirmPassword) ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "Passwords do not match." });
  if (value.newPassword === value.currentPassword) ctx.addIssue({ code: "custom", path: ["newPassword"], message: "Choose a different password." });
});
