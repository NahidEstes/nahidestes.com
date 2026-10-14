import { resolveRedirect } from "@/lib/redirects";
import { diagnostic } from "@/lib/diagnostics";
import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";

export async function proxy(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith("/admin")) { try { const destination = await resolveRedirect(request.nextUrl.pathname); return destination ? NextResponse.redirect(new URL(destination, request.url), 308) : NextResponse.next(); } catch { diagnostic("CONTENT_READ_FAILED"); return new NextResponse("Content is temporarily unavailable. Please retry shortly.", { status: 503 }); } }
  if (request.nextUrl.pathname === "/admin/login") return NextResponse.next();
  const token = await getToken({ req: request, secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET });
  if (!token) return NextResponse.redirect(new URL("/admin/login", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/journal/:path*", "/places-culture/:path*", "/work/:path*", "/photography/:path*", "/topics/:path*", "/destinations/:path*"] };
