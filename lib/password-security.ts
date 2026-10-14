import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { User } from "@/models/User";
import { SecurityRateBucket } from "@/models/SecurityRateBucket";
import { newPasswordSchema } from "@/lib/password-policy";
export async function allowPasswordAttempt(id: string) {
  const key = createHash("sha256").update(`password-change:${id}`).digest("hex"); const now = new Date(); const expired = { $lte: [{ $ifNull: ["$expiresAt", new Date(0)] }, now] };
  try {
    const doc = await SecurityRateBucket.findOneAndUpdate({ _id: key }, [{ $set: { count: { $cond: [expired, 1, { $add: [{ $ifNull: ["$count", 0] }, 1] }] }, expiresAt: { $cond: [expired, new Date(now.getTime() + 15 * 60_000), "$expiresAt"] } } }], { upsert: true, returnDocument: "after", updatePipeline: true }).lean();
    return Number(doc?.count || 6) <= 5;
  } catch { return false; }
}
export async function changeAdminPassword(id: string, currentPassword: string, newPassword: string) {
  const password = newPasswordSchema.parse(newPassword); const user = await User.findOne({ _id: id, role: "admin" }).select("+passwordHash").lean();
  if (!user || !await bcrypt.compare(currentPassword, user.passwordHash) || await bcrypt.compare(password, user.passwordHash)) return false;
  const passwordHash = await bcrypt.hash(password, 12);
  const result = await User.updateOne({ _id: id, role: "admin", passwordHash: user.passwordHash }, { $set: { passwordHash }, $inc: { authVersion: 1 }, $unset: { resetTokenHash: "", resetTokenExpiresAt: "" } }); return result.modifiedCount === 1;
}
// No mail adapter exists in this repository. These primitives are deliberately
// not exposed by an email-request endpoint. Tokens may only be handed directly
// to a future approved transactional adapter, never returned or logged publicly.
export async function issuePasswordReset(id: string, now = new Date()) {
  const token = randomBytes(32).toString("hex"); const resetTokenHash = createHash("sha256").update(token).digest("hex");
  const result = await User.updateOne({ _id: id, role: "admin" }, { $set: { resetTokenHash, resetTokenExpiresAt: new Date(now.getTime() + 15 * 60_000) } });
  return result.matchedCount ? token : null;
}
export async function consumePasswordReset(token: string, password: string, now = new Date()) {
  if (!/^[a-f\d]{64}$/.test(token)) return false;
  const parsed = newPasswordSchema.safeParse(password); if (!parsed.success) return false;
  const passwordHash = await bcrypt.hash(parsed.data, 12); const resetTokenHash = createHash("sha256").update(token).digest("hex");
  const result = await User.updateOne({ role: "admin", resetTokenHash, resetTokenExpiresAt: { $gt: now } }, { $set: { passwordHash }, $inc: { authVersion: 1 }, $unset: { resetTokenHash: "", resetTokenExpiresAt: "" } }); return result.modifiedCount === 1;
}
export async function resetAdminPassword(email: string, password: string) {
  const passwordHash = await bcrypt.hash(newPasswordSchema.parse(password), 12);
  const result = await User.updateOne({ email: email.trim().toLowerCase(), role: "admin" }, { $set: { passwordHash }, $inc: { authVersion: 1 }, $unset: { resetTokenHash: "", resetTokenExpiresAt: "" } }); return result.modifiedCount === 1;
}
