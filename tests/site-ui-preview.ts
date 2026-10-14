// Disposable loopback-only UI fixture. Not imported by the application.
// Authenticated test cookies stay in memory; no production credentials are used.
import { createServer } from "node:http";
import { startSiteFixture, unusedPort } from "./site-http-fixture";
import { testImage } from "./search-fixtures";
import { defaultHomepageConfig } from "../lib/homepage-config";
async function main() {
  const fixture = await startSiteFixture(); const db = fixture.db;
  await db.collection("contactmessages").insertOne({ name: "Disposable QA sender", email: "sender@example.test", subject: "QA website inquiry", message: "A disposable full message for responsive inbox verification.", status: "unread", internalNote: "", inquiryType: "project", projectType: "QA website", budgetRange: "To discuss", timeline: "Next month", createdAt: new Date(), updatedAt: new Date() });
  await db.collection("projects").updateOne({ slug: "qa-fixture-3-0" }, { $set: { year: 2025, caseStudy: { role: "QA developer", problem: "A configured QA problem.", approach: "An isolated QA approach." }, gallery: [{ url: testImage, alt: "QA gallery landscape", caption: "QA screenshot caption" }] } });
  const publicPost = (await db.collection("posts").findOne({ slug: "qa-fixture-0-0" }))!;
  await db.collection("curatedpages").insertOne({ kind: "topics", title: "QA curated collection", slug: "qa-ui-topic", introduction: "An explicitly configured temporary editorial introduction for this QA-only collection. These fixtures are not real published owner stories.", status: "published", references: [{ type: "posts", id: String(publicPost._id) }], featuredReferences: [], taxonomy: { tags: [], country: "", location: "" }, deletedAt: null, version: 1, updatedAt: new Date() });
  await db.collection("sitesettings").updateOne({ key: "primary" }, { $set: { services: { heading: "QA collaboration", introduction: "Temporary configured QA content.", services: [{ title: "QA service", description: "A configured test service, not a real claim.", deliverables: ["QA handoff"] }], process: ["QA planning", "QA review"], clientTypes: ["QA teams"], projectTypes: ["QA website"], deliverables: [], availability: "", contactLabel: "Discuss a project" } } });
  // Clear build-time public cache without changing production configuration.
  await fixture.request("/api/admin/site-config/homepage", "PUT", defaultHomepageConfig);
  const server = createServer(async (request, response) => {
    try {
      if (request.url === "/__qa/stop" && request.method === "POST") { response.writeHead(200, { "content-type": "text/plain" }); response.end("Closing disposable QA."); void stop(); return; }
      // Deliberate test error: verify retention and loading release in the browser.
      if (request.url === "/api/contact" && request.method === "POST") { response.writeHead(503, { "content-type": "application/json" }); response.end(JSON.stringify({ message: "QA contact save failed; your form has been kept." })); return; }
      const chunks: Buffer[] = []; let size = 0; for await (const chunk of request) { size += chunk.length; if (size > 2_000_000) throw new Error("Bounded fixture body"); chunks.push(chunk); }
      const headers = new Headers(); for (const [key, value] of Object.entries(request.headers)) if (value && !["host", "connection", "content-length", "cookie", "accept-encoding"].includes(key)) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
      headers.set("cookie", fixture.admin); if (headers.has("origin")) headers.set("origin", fixture.base);
      const upstream = await fetch(`${fixture.base}${request.url}`, { method: request.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined, redirect: "manual" });
      const resultHeaders: Record<string, string> = {}; upstream.headers.forEach((value, key) => { if (!["content-encoding", "content-length", "transfer-encoding", "connection", "set-cookie"].includes(key)) resultHeaders[key] = value; });
      response.writeHead(upstream.status, resultHeaders); response.end(Buffer.from(await upstream.arrayBuffer()));
    } catch { response.writeHead(503, { "content-type": "text/plain" }); response.end("Isolated UI fixture unavailable."); }
  });
  const port = await unusedPort(); await new Promise<void>((done) => server.listen(port, "127.0.0.1", done));
  console.log(`Disposable UI QA ready at http://127.0.0.1:${port}. Contact submissions deliberately fail. No credentials are printed.`);
  let closing = false;
  async function stop() { if (closing) return; closing = true; server.closeAllConnections(); await new Promise<void>((done) => server.close(() => done())); await fixture.stop(); console.log("Disposable UI test records removed; application data unchanged."); }
  process.once("SIGINT", () => void stop()); process.once("SIGTERM", () => void stop()); setTimeout(() => void stop(), 20 * 60_000).unref();
}
main().catch(() => { console.error("UI fixture startup failed. Run a successful build and check local test MongoDB."); process.exitCode = 1; });
