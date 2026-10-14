import dotenv from "dotenv";
import { createEncryptedBackup, databaseName, privateBackupPath } from "../lib/database-backup";
dotenv.config({ path: ".env.local", quiet: true }); dotenv.config({ quiet: true });
async function main() {
  const uri = process.env.MONGODB_URI; const output = process.env.BACKUP_OUTPUT_PATH; if (!uri || !output) throw new Error("Missing configuration."); databaseName(uri); privateBackupPath(output);
  if (!process.argv.includes("--apply")) { console.log("DRY RUN: no backup was generated. Set a private key and path; pause application writes before --apply."); return; }
  if (process.env.BACKUP_MAINTENANCE_ACK !== "true") throw new Error("Pause application writes and acknowledge maintenance first.");
  await createEncryptedBackup(uri, output, process.env.BACKUP_ENCRYPTION_KEY || ""); console.log("Encrypted MongoDB archive created. Verify it with an isolated restore and protect the encryption key separately.");
}
main().catch(() => { console.error("Backup not completed. Check private configuration, maintenance acknowledgement, filesystem permissions and MongoDB Database Tools. No credentials were logged."); process.exitCode = 1; });
