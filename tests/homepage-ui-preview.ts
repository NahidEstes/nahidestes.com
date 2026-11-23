// Disposable, loopback-only preview against the real authenticated app and a
// dedicated QA database. Session cookies stay in memory and are never printed.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { startSiteFixture, unusedPort } from "./site-http-fixture";
import { defaultHomepageConfig } from "../lib/homepage-config";
import { workProjects } from "../lib/work-projects";

async function main() {
  const fixture = await startSiteFixture();
  const form = new FormData();
  form.set("file", new File([await readFile("public/images/work/homely-cover.webp")], "Homepage sample cover.webp", { type: "image/webp" }));
  const upload = await fetch(`${fixture.base}/api/upload`, { method: "POST", headers: { cookie: fixture.admin }, body: form });
  if (!upload.ok) throw new Error("QA photo upload failed");
  const photo = (await upload.json()).data;
  await fixture.db.collection("projects").insertMany(workProjects.map((item) => ({ ...Object.fromEntries(Object.entries(item).filter(([key]) => key !== "_id")), deletedAt: null, publishedAt: new Date(item.publishedAt) })));
  await fixture.db.collection("sitesettings").updateOne({ key: "primary" }, { $set: { siteTitle: "Nahid Estes" } });
  await fixture.request("/api/admin/site-config/homepage", "PUT", { ...defaultHomepageConfig, heroImage: photo.url, heroAlt: "Sample Homely cover for the local editor preview" });
  let failNextSave = false; let closing = false;
  const server = createServer(async (request, response) => {
    try {
      if (request.url === "/__qa/stop" && request.method === "POST") { response.writeHead(200); response.end("Stopping disposable preview"); void stop(); return; }
      if (request.url === "/__qa/fail-next-save" && request.method === "POST") { failNextSave = true; response.writeHead(200); response.end("Next save will fail once"); return; }
      if (request.url === "/api/admin/site-config/homepage" && request.method === "PUT" && failNextSave) { failNextSave = false; response.writeHead(503, { "content-type": "application/json" }); response.end(JSON.stringify({ ok: false, error: { code: "QA_FAILURE", message: "Temporary test connection failure. Please retry." } })); return; }
      const chunks: Buffer[] = []; let size = 0;
      for await (const chunk of request) { size += chunk.length; if (size > 3_300_000) throw new Error("Bounded QA request"); chunks.push(chunk); }
      const headers = new Headers();
      for (const [key, value] of Object.entries(request.headers)) if (value && !["host", "connection", "content-length", "cookie", "accept-encoding"].includes(key)) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
      headers.set("cookie", fixture.admin); if (headers.has("origin")) headers.set("origin", fixture.base);
      const upstream = await fetch(`${fixture.base}${request.url}`, { method: request.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined, redirect: "manual" });
      const forwarded: Record<string, string> = {}; upstream.headers.forEach((value, key) => { if (!["content-encoding", "content-length", "transfer-encoding", "connection", "set-cookie"].includes(key)) forwarded[key] = value; });
      response.writeHead(upstream.status, forwarded); response.end(Buffer.from(await upstream.arrayBuffer()));
    } catch { response.writeHead(503); response.end("Local preview unavailable"); }
  });
  const port = await unusedPort(); await new Promise<void>((done) => server.listen(port, "127.0.0.1", done));
  console.log(`Homepage UI preview ready at http://127.0.0.1:${port}/admin/homepage (disposable sample data).`);
  async function stop() { if (closing) return; closing = true; server.closeAllConnections(); await new Promise<void>((done) => server.close(() => done())); await fixture.stop(); console.log("Disposable homepage preview cleaned up."); }
  process.once("SIGINT", () => void stop()); process.once("SIGTERM", () => void stop()); setTimeout(() => void stop(), 30 * 60_000).unref();
}
main().catch(() => { console.error("Homepage QA preview could not start."); process.exitCode = 1; });
