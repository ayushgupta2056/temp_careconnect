import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/jwt";

/**
 * First line of defence for /admin and /scan. Every server action and route
 * handler ALSO calls requireRole(), so hiding UI is never the only protection.
 */
const SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
  ? process.env.SESSION_SECRET
  : "dev-session-secret-change-me-please";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isAdmin = pathname.startsWith("/admin");
  const isScan = pathname.startsWith("/scan");
  if (pathname === "/admin/login" || pathname === "/scan/login") return NextResponse.next();

  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value, SECRET);
  if (isAdmin && session?.role !== "admin") {
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (isScan && !session) {
    return NextResponse.redirect(new URL("/scan/login", req.url));
  }
  const res = NextResponse.next();
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}

export const config = {
  matcher: ["/admin/:path*", "/scan/:path*"],
};
