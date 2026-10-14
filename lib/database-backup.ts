import { spawn } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { appendFile, link, mkdtemp, open, rmdir, realpath, stat, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { Writable } from "node:stream";
import mongoose from "mongoose";
const magic = Buffer.from("NAHID_BACKUP_V1\n");
function key(value: string) { if (!/^[a-f\d]{64}$/i.test(value)) throw new Error("Use a private 256-bit backup key."); return Buffer.from(value, "hex"); }
export function databaseName(uri: string) { const name = new URL(uri).pathname.slice(1); if (!/^[a-zA-Z0-9_-]+$/.test(name) || ["admin", "local", "config"].includes(name)) throw new Error("Use an explicit application database."); return name; }
export function privateBackupPath(path: string, workspace = process.cwd()) {
  if (!isAbsolute(path)) throw new Error("Use an absolute private backup path outside the repository."); const target = resolve(path); const rel = relative(resolve(workspace), target);
  if (!rel.startsWith("..") && !isAbsolute(rel)) throw new Error("Backups cannot be stored inside the repository.");
  return target;
}
async function verifyPhysicalParent(path: string) { const parent = await realpath(dirname(path)); privateBackupPath(join(parent, "checked-backup-path"), await realpath(process.cwd())); }
async function secureConfig(uri: string) {
  const directory = await mkdtemp(join(tmpdir(), "nahid-mongo-tools-")); const path = join(directory, "connection.yml");
  try {
    if (process.platform === "win32") {
      const principal = `${process.env.USERDOMAIN}\\${process.env.USERNAME}`;
      const acl = spawn("icacls", [directory, "/inheritance:r", "/grant:r", `${principal}:(OI)(CI)F`], { stdio: "ignore", windowsHide: true });
      const code = await new Promise<number | null>((done, reject) => { acl.on("error", reject); acl.on("exit", done); }); if (code !== 0) throw new Error("Private configuration permissions could not be secured.");
    }
    await writeFile(path, `uri: ${JSON.stringify(uri)}\n`, { mode: 0o600, flag: "wx" });
    return { path, cleanup: async () => { await unlink(path); await rmdir(directory); } };
  } catch { await unlink(path).catch(() => {}); await rmdir(directory).catch(() => {}); throw new Error("Private tool configuration could not be created."); }
}
function command(name: string, args: string[]) {
  const child = spawn(name, args, { stdio: ["pipe", "pipe", "ignore"], windowsHide: true });
  const finished = new Promise<void>((done, reject) => { child.on("error", () => reject(new Error("MongoDB Database Tools are unavailable."))); child.on("close", (code) => code === 0 ? done() : reject(new Error("MongoDB Database Tools operation failed."))); });
  // Attach immediately so an early process failure cannot be unhandled.
  void finished.catch(() => {}); return { child, finished };
}
export async function createEncryptedBackup(uri: string, output: string, encryptionKey: string) {
  const name = databaseName(uri); const target = privateBackupPath(output); const secret = key(encryptionKey); const config = await secureConfig(uri); const partial = `${target}.${randomBytes(6).toString("hex")}.partial`;
  let child: ReturnType<typeof command>["child"] | undefined;
  try {
    // The parent directory must already exist and have private filesystem ACLs.
    await stat(dirname(target)); await verifyPhysicalParent(target); const iv = randomBytes(12); const file = await open(partial, "wx", 0o600); await file.write(Buffer.concat([magic, iv])); await file.close();
    const operation = command("mongodump", ["--config", config.path, "--db", name, "--archive", "--gzip", "--quiet"]); child = operation.child;
    const cipher = createCipheriv("aes-256-gcm", secret, iv);
    await Promise.all([pipeline(child.stdout!, cipher, createWriteStream(partial, { flags: "a", mode: 0o600 })), operation.finished]);
    await appendFile(partial, cipher.getAuthTag());
    // link is exclusive: never overwrite an existing backup.
    await link(partial, target); await unlink(partial);
    return { format: "MongoDB archive + gzip + AES-256-GCM", database: name, completedAt: new Date().toISOString() };
  } catch { child?.kill(); await unlink(partial).catch(() => {}); throw new Error("Backup failed. No existing backup was overwritten."); }
  finally { secret.fill(0); await config.cleanup(); }
}
async function decryptStream(path: string, encryptionKey: string) {
  const file = await open(path, "r"); const size = (await file.stat()).size; const headerSize = magic.length + 12; const header = Buffer.alloc(headerSize); const tag = Buffer.alloc(16);
  try { if (size <= headerSize + 16) throw new Error("Invalid backup."); await file.read(header, 0, headerSize, 0); await file.read(tag, 0, 16, size - 16); } finally { await file.close(); }
  if (!header.subarray(0, magic.length).equals(magic)) throw new Error("Invalid backup.");
  const secret = key(encryptionKey); const decipher = createDecipheriv("aes-256-gcm", secret, header.subarray(magic.length)); secret.fill(0); decipher.setAuthTag(tag);
  return { source: createReadStream(path, { start: headerSize, end: size - 17 }), decipher };
}
export async function restoreBackupToIsolatedDatabase(targetUri: string, input: string, encryptionKey: string, sourceName: string) {
  const targetName = databaseName(targetUri);
  if (!/^mongodb:\/\/127\.0\.0\.1:27017\/nahidestes_restore_test_[a-zA-Z0-9]+(?:\?|$)/.test(targetUri) || !/^nahidestes_restore_test_[a-zA-Z0-9]+$/.test(targetName)) throw new Error("Restore scripts only allow an empty isolated loopback test database.");
  if (!/^[a-zA-Z0-9_-]+$/.test(sourceName)) throw new Error("Invalid source database name.");
  const path = privateBackupPath(input); await verifyPhysicalParent(path); privateBackupPath(await realpath(path), await realpath(process.cwd()));
  // Verify the entire GCM tag BEFORE any database writes, then decrypt again
  // directly into mongorestore. No plaintext archive is written to disk.
  const verify = await decryptStream(path, encryptionKey); await pipeline(verify.source, verify.decipher, new Writable({ write(_chunk, _encoding, done) { done(); } }));
  // A database in the tool URI becomes an implicit namespace filter before
  // renaming. Use the same verified server, but filter the SOURCE explicitly.
  const toolUri = new URL(targetUri); toolUri.pathname = "/";
  const client = new mongoose.mongo.MongoClient(targetUri, { serverSelectionTimeoutMS: 5000 }); const config = await secureConfig(toolUri.href); let child: ReturnType<typeof command>["child"] | undefined;
  try {
    await client.connect(); if (await client.db(targetName).listCollections({}, { nameOnly: true }).hasNext()) throw new Error("Restore target must be empty.");
    const operation = command("mongorestore", ["--config", config.path, "--archive", "--gzip", "--nsInclude", `${sourceName}.*`, "--nsFrom", `${sourceName}.*`, "--nsTo", `${targetName}.*`, "--stopOnError", "--quiet"]); child = operation.child;
    const decrypted = await decryptStream(path, encryptionKey); await Promise.all([pipeline(decrypted.source, decrypted.decipher, child.stdin!), operation.finished]); return { restored: true, database: targetName };
  } finally { if (child?.exitCode === null) child.kill(); await client.close(); await config.cleanup(); }
}
