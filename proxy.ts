import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const STAFF_COOKIE = "rqm_staff_sid";

function hasStaffCookie(request: NextRequest) {
  const value = request.cookies.get(STAFF_COOKIE)?.value || "";
  return /^[a-f0-9]{64}\.[A-Za-z0-9_-]+$/.test(value);
}

/** Point 5 — security headers + staff gate (APIs still re-check sessions). */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (
    path.startsWith("/api/kitchen") ||
    path.startsWith("/api/reception") ||
    path.startsWith("/api/owner") ||
    path.startsWith("/api/hotel-owner") ||
    path.startsWith("/api/front-desk") ||
    path.startsWith("/api/room-service") ||
    path.startsWith("/api/housekeeping") ||
    path.startsWith("/api/waiter")
  ) {
    if (!hasStaffCookie(request)) {
      return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
    }
  }

  if (
    path === "/kitchen" ||
    path.startsWith("/kitchen/") ||
    path === "/reception" ||
    path.startsWith("/reception/") ||
    path === "/owner" ||
    path.startsWith("/owner/") ||
    path === "/hotel-owner" ||
    path.startsWith("/hotel-owner/") ||
    path === "/front-desk" ||
    path.startsWith("/front-desk/") ||
    path === "/room-service" ||
    path.startsWith("/room-service/") ||
    path === "/housekeeping" ||
    path.startsWith("/housekeeping/") ||
    path === "/waiter" ||
    path.startsWith("/waiter/")
  ) {
    if (!hasStaffCookie(request)) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", `${path}${request.nextUrl.search}`);
      return NextResponse.redirect(login);
    }
  }

  const response = NextResponse.next();
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("X-DNS-Prefetch-Control", "off");
  if (
    path.startsWith("/login") ||
    path.startsWith("/kitchen") ||
    path.startsWith("/reception") ||
    path.startsWith("/owner") ||
    path.startsWith("/hotel-owner") ||
    path.startsWith("/front-desk") ||
    path.startsWith("/room-service") ||
    path.startsWith("/housekeeping") ||
    path.startsWith("/waiter") ||
    path.startsWith("/api/staff") ||
    path.startsWith("/api/kitchen") ||
    path.startsWith("/api/reception") ||
    path.startsWith("/api/owner") ||
    path.startsWith("/api/hotel-owner") ||
    path.startsWith("/api/front-desk") ||
    path.startsWith("/api/room-service") ||
    path.startsWith("/api/housekeeping") ||
    path.startsWith("/api/waiter")
  ) {
    response.headers.set("Cache-Control", "no-store");
  }
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
