import dotenv from "dotenv";
import mongoose from "mongoose";
import { z } from "zod";
import { newPasswordSchema } from "../lib/password-policy";
import { resetAdminPassword } from "../lib/password-security";
dotenv.config({ path: ".env.local", quiet: true }); dotenv.config({ quiet: true });
async function hiddenPassword(): Promise<string> {
  if (!process.stdin.isTTY) throw new Error("Use a private interactive terminal or the server-only RESET_ADMIN_PASSWORD environment variable.");
  process.stdout.write("New password (hidden): "); process.stdin.setEncoding("utf8"); process.stdin.setRawMode(true); process.stdin.resume();
  return new Promise((resolve, reject) => {
    let value = "";
    const finish = () => { process.stdin.off("data", onData); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write("\n"); };
    const onData = (chunk: string) => { for (const char of chunk) { if (char === "\u0003") { finish(); reject(new Error("Cancelled.")); return; } if (char === "\r" || char === "\n") { finish(); resolve(value); return; } if (char === "\u007f" || char === "\b") value = Array.from(value).slice(0, -1).join(""); else if (char >= " ") value += char; } };
    process.stdin.on("data", onData);
  });
}
async function main() {
  if (process.argv.some((arg) => arg.startsWith("--password") || arg.startsWith("--email"))) throw new Error("Do not put credentials in command arguments. Use server-only environment variables.");
  const email = z.email().parse(process.env.RESET_ADMIN_EMAIL || process.env.ADMIN_EMAIL); if (!process.env.MONGODB_URI) throw new Error("Database is not configured.");
  if (!process.argv.includes("--apply")) { console.log("DRY RUN: no password or account was changed. Use --apply in a private terminal to reset an existing admin."); return; }
  const password = newPasswordSchema.parse(process.env.RESET_ADMIN_PASSWORD || await hiddenPassword());
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 });
  await resetAdminPassword(email, password);
  console.log("Reset completed if an eligible admin matched. Existing sessions are invalidated on a matched reset. No account was created.");
}
main().catch(() => { console.error("Reset was not completed. Check server-only configuration, password policy and database availability. Credentials were not logged."); process.exitCode = 1; }).finally(() => mongoose.disconnect());
