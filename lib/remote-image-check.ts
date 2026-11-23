import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";
import { isAllowedImageUrl, isBundledWorkImageUrl, isUploadedImageUrl } from "@/lib/images";
import { connectDB } from "@/lib/db";
import { MediaAsset } from "@/models/MediaAsset";
export function isPublicAddress(address: string) {
  if (isIP(address) === 4) { const [a, b, c] = address.split(".").map(Number); return !(a === 0 || a === 10 || a === 127 || a >= 224 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && (b === 168 || b === 0 || b === 2) || a === 100 && b >= 64 && b <= 127 || a === 198 && (b === 18 || b === 19 || b === 51 && c === 100) || a === 203 && b === 0 && c === 113); }
  return isIP(address) === 6 && /^[23]/i.test(address) && !/^2001:db8:/i.test(address);
}
export type RemoteImageResult = { url: string; code: string; severity: "error" | "recommendation" | "ok"; checkedAt: string };
export async function checkRemoteImage(value: string): Promise<RemoteImageResult> {
  const result = (code: string, severity: RemoteImageResult["severity"]): RemoteImageResult => ({ url: value, code, severity, checkedAt: new Date().toISOString() });
  if (isBundledWorkImageUrl(value)) return result("OK", "ok");
  if (isUploadedImageUrl(value)) {
    try { if (!await connectDB()) return result("CHECK_INCONCLUSIVE", "recommendation"); return await MediaAsset.exists({ _id: value.slice(7) }) ? result("OK", "ok") : result("HTTP_404", "error"); }
    catch { return result("CHECK_INCONCLUSIVE", "recommendation"); }
  }
  let current = value;
  for (let hop = 0; hop < 3; hop++) {
    if (!isAllowedImageUrl(current)) return result("UNSUPPORTED_URL", "error");
    try {
      const url = new URL(current); let timer: ReturnType<typeof setTimeout> | undefined;
      const addresses = await Promise.race([lookup(url.hostname, { all: true }), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), 2000); })]).finally(() => clearTimeout(timer));
      if (!addresses.length || addresses.some((entry) => !isPublicAddress(entry.address))) return result("BLOCKED_ADDRESS", "error");
      // Pin the validated DNS answer for this request, preventing DNS rebinding.
      const address = addresses[0];
      const response = await new Promise<{ status: number; location?: string; contentType?: string }>((resolve, reject) => {
        const req = httpsRequest(url, { method: "HEAD", agent: false, family: address.family, timeout: 2000, maxHeaderSize: 16384, lookup: (_host, _options, callback) => callback(null, address.address, address.family) }, (res) => { resolve({ status: res.statusCode || 0, location: res.headers.location, contentType: res.headers["content-type"] }); res.destroy(); });
        req.on("timeout", () => req.destroy(new Error("timeout"))); req.on("error", reject); req.end();
      });
      if ([301, 302, 303, 307, 308].includes(response.status) && response.location) { current = new URL(response.location, current).href; continue; }
      if ([404, 410].includes(response.status)) return result(`HTTP_${response.status}`, "error");
      if (response.status >= 200 && response.status < 300) return response.contentType && !response.contentType.startsWith("image/") ? result("NOT_AN_IMAGE", "error") : result("OK", "ok");
      return result(`HTTP_${response.status}_UNCONFIRMED`, "recommendation");
    } catch { return result("CHECK_INCONCLUSIVE", "recommendation"); }
  }
  return result("REDIRECT_LIMIT", "recommendation");
}
