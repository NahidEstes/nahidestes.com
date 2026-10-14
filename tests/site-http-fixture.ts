import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { prepareSearchFixtures } from "./search-fixtures";
import { isolatedBuild } from "./isolated-build";
import { defaultHomepageConfig } from "../lib/homepage-config";
export async function unusedPort() {
  const probe = createServer(); await new Promise<void>((done) => probe.listen(0, "127.0.0.1", done));
  const address = probe.address(); assert.ok(address && typeof address === "object");
  await new Promise<void>((done, reject) => probe.close((error) => error ? reject(error) : done())); return address.port;
}
export async function startSiteFixture() {
  const database = `nahidestes_qa_site_http_${Date.now()}`; const uri = `mongodb://127.0.0.1:27017/${database}`;
  const previous = process.env.MONGODB_URI; process.env.MONGODB_URI = uri;
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 }); const db = mongoose.connection.db!;
  await prepareSearchFixtures(db); const password = randomUUID(); const secret = randomUUID(); const cronSecret = randomUUID();
  await db.collection("users").insertMany(await Promise.all(["admin", "editor"].map(async (role) => ({ name: "Disposable QA account", email: `qa-${role}@example.test`, passwordHash: await bcrypt.hash(password, 12), role, authVersion: 0 }))));
  await db.collection("sitesettings").insertOne({ key: "primary", siteTitle: "QA portfolio", tagline: "QA editorial tagline", biography: "Disposable fixture biography, not real personal history.", email: "qa-contact@example.test", socialLinks: { instagram: "#", linkedin: "https://www.linkedin.com/" }, contactDetails: {} });
  const port = await unusedPort(); const base = `http://127.0.0.1:${port}`;
  let runtime: Awaited<ReturnType<typeof isolatedBuild>>;
  try { runtime = await isolatedBuild(); } catch (error) { await db.dropDatabase(); await mongoose.disconnect(); if (previous === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous; throw error; }
  const child: ChildProcess = spawn(process.execPath, [runtime.executable, "start", runtime.directory, "--hostname", "127.0.0.1", "--port", String(port)], { cwd: runtime.directory, env: { ...process.env, MONGODB_URI: uri, AUTH_SECRET: secret, NEXTAUTH_SECRET: secret, NEXTAUTH_URL: base, DATA_DEMO_MODE: "false", CRON_SECRET: cronSecret }, stdio: "ignore", windowsHide: true });
  async function stop() {
    if (child.exitCode === null) { const ended = new Promise<void>((done) => child.once("exit", () => done())); child.kill(); await ended; }
    if (mongoose.connection.db?.databaseName === database && /^nahidestes_qa_site_http_\d+$/.test(database)) await mongoose.connection.db.dropDatabase(); await mongoose.disconnect();
    if (previous === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = previous;
    await runtime.stop();
  }
  try {
    let ready = false;
    for (let i = 0; i < 80; i++) { if (child.exitCode !== null) break; try { ready = (await fetch(`${base}/api/auth/csrf`, { signal: AbortSignal.timeout(1000) })).ok; } catch {} if (ready) break; await delay(250); }
    assert.ok(ready, "Run npm run build before HTTP tests.");
    const cookiesFrom = (response: Response) => response.headers.getSetCookie().map((value) => value.split(";")[0]);
    async function login(role: "admin" | "editor") {
      const csrf = await fetch(`${base}/api/auth/csrf`); const csrfCookies = cookiesFrom(csrf); const token = (await csrf.json()).csrfToken;
      const response = await fetch(`${base}/api/auth/callback/credentials`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", cookie: csrfCookies.join("; ") }, body: new URLSearchParams({ csrfToken: token, email: `qa-${role}@example.test`, password, callbackUrl: `${base}/admin`, json: "true" }), redirect: "manual" });
      const cookies = [...csrfCookies, ...cookiesFrom(response)].join("; "); const session = await (await fetch(`${base}/api/auth/session`, { headers: { cookie: cookies } })).json(); assert.equal(session.user?.role, role); return cookies;
    }
    const admin = await login("admin"); const editor = await login("editor");
    const request = (path: string, method = "GET", body?: unknown, cookie = admin, extra: Record<string, string> = {}) => fetch(`${base}${path}`, { method, headers: { cookie, ...extra, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
    assert.equal((await request("/api/admin/site-config/homepage", "PUT", defaultHomepageConfig)).status, 200);
    return { db, base, request, admin, editor, password, cronSecret, stop };
  } catch (error) { await stop(); throw error; }
}
