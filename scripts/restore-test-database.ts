import dotenv from "dotenv";
import { restoreBackupToIsolatedDatabase } from "../lib/database-backup";
dotenv.config({ path: ".env.local", quiet: true }); dotenv.config({ quiet: true });
async function main() {
  if (!process.argv.includes("--apply")) { console.log("DRY RUN: no database was restored. Only empty isolated loopback test databases are permitted."); return; }
  await restoreBackupToIsolatedDatabase(process.env.MONGODB_RESTORE_URI || "", process.env.BACKUP_INPUT_PATH || "", process.env.BACKUP_ENCRYPTION_KEY || "", process.env.BACKUP_SOURCE_DATABASE || ""); console.log("Isolated restore completed. Verify records, statuses, settings, references, roles and indexes before considering a production recovery.");
}
main().catch(() => { console.error("Restore not completed. Check private configuration, archive integrity and the empty isolated test target. Never restore directly over the live database."); process.exitCode = 1; });
