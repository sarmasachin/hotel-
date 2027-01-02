import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isHotelBoardPath } from "@/lib/staff-route-access";

const STAFF_COOKIE = "rqm_staff_sid";

function hasStaffCookie(request: NextRequest) {
  const value = request.cookies.get(STAFF_COOKIE)?.value || "";
  return /^[a-f0-9]{64}\.[A-Za-z0-9_-]+$/.test(value);
}

function contentSecurityPolicy(nonce: string) {
  const isDev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://checkout.razorpay.com${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com",
    "frame-src https://api.razorpay.com https://checkout.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function applySecurityHeaders(response: NextResponse, path: string, nonce: string) {
  const csp = contentSecurityPolicy(nonce);
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("X-DNS-Prefetch-Control", "off");
  if (
    path.startsWith("/login") ||
    path.startsWith("/hotel-signup") ||
    path.startsWith("/restaurant-signup") ||
    path.startsWith("/kitchen") ||
    path.startsWith("/reception") ||
    path.startsWith("/owner") ||
    path.startsWith("/hotel-owner") ||
    path.startsWith("/front-desk") ||
    path.startsWith("/room-service") ||
    path.startsWith("/housekeeping") ||
    path.startsWith("/waiter") ||
    path.startsWith("/api/staff") ||
    path.startsWith("/api/hotel/signup") ||
    path.startsWith("/api/restaurant/signup") ||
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

/** Point 5 — security headers + staff gate (APIs still re-check sessions). */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy(nonce));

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
      return applySecurityHeaders(
        NextResponse.json({ ok: false, error: "Your session has expired. Please sign in again." }, { status: 401 }),
        path,
        nonce,
      );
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
      if (isHotelBoardPath(path)) login.searchParams.set("venue", "hotel");
      login.searchParams.set("next", `${path}${request.nextUrl.search}`);
      return applySecurityHeaders(NextResponse.redirect(login), path, nonce);
    }
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  return applySecurityHeaders(response, path, nonce);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
