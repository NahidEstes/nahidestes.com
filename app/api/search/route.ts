import { NextResponse } from "next/server";
import { emptySearchResponse, parseSearchParams } from "@/lib/search-core";
import { searchPublicContent } from "@/lib/search";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 100) || "local";
  const rate = checkRateLimit(`search:${ip}`, 90, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many searches. Please try again in a minute." }, { status: 429, headers: { "Retry-After": String(Math.ceil((rate.resetAt - Date.now()) / 1000)) } });
  let state;
  try { state = parseSearchParams(params); } catch { return NextResponse.json({ error: "Invalid search parameters. Use a query of up to 120 characters and a page between 1 and 50." }, { status: 400 }); }
  if (params.get("suggest") === "1") { state.limit = 6; state.page = 1; if (state.q.length < 2) return NextResponse.json(emptySearchResponse(state), { headers: { "Cache-Control": "no-store" } }); }
  try { return NextResponse.json(await searchPublicContent(state), { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ error: "Search is temporarily unavailable. Please try again shortly." }, { status: 503 }); }
}
