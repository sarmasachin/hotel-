import { NextResponse } from "next/server";
import {
  clearRateLimit,
  clientKeyFromRequest,
  peekRateLimit,
  rateLimitedJson,
  recordRateLimitHit,
} from "@/lib/hotel-rate-limit";

type LockBucket = { fails: number; lockedUntil: number };

const globalStore = globalThis as typeof globalThis & {
  __rqmStaffLockouts?: Map<string, LockBucket>;
};

function locks() {
  if (!globalStore.__rqmStaffLockouts) globalStore.__rqmStaffLockouts = new Map();
  return globalStore.__rqmStaffLockouts;
}

const FAIL_LIMIT = 5;
const EMAIL_FAIL_LIMIT = 8;
const LOCK_MS = 15 * 60 * 1000;

export function staffClientMeta(request: Request) {
  return {
    ip: clientKeyFromRequest(request),
    userAgent: request.headers.get("user-agent")?.slice(0, 300) || "unknown",
  };
}

/** Same-origin only for staff mutating routes (blocks classic CSRF). */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("host");
  if (!host) return false;

  const allowed = new Set<string>();
  allowed.add(`http://${host}`);
  allowed.add(`https://${host}`);
  // Local Next sometimes flips localhost / 127.0.0.1
  if (host.startsWith("localhost")) allowed.add(`http://127.0.0.1:${host.split(":")[1] || "80"}`);
  if (host.startsWith("127.0.0.1")) allowed.add(`http://localhost:${host.split(":")[1] || "80"}`);

  if (origin) {
    try {
      const url = new URL(origin);
      return allowed.has(`${url.protocol}//${url.host}`);
    } catch {
      return false;
    }
  }
  if (referer) {
    try {
      const url = new URL(referer);
      return allowed.has(`${url.protocol}//${url.host}`);
    } catch {
      return false;
    }
  }
  // Non-browser clients with neither Origin nor Referer are rejected.
  return false;
}

export function sameOriginFailedJson() {
  return NextResponse.json(
    { ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." },
    { status: 403 },
  );
}

const LOGIN_WINDOW_MS = 15 * 60 * 1000;

function loginEmailKey(email: string) {
  return `staff-login-email:${email.trim().toLowerCase() || "unknown"}`;
}

export function loginRateLimited(request: Request, email: string) {
  const ip = clientKeyFromRequest(request);
  const byIp = peekRateLimit(`staff-login-ip:${ip}`, 10, LOGIN_WINDOW_MS);
  if (!byIp.ok) return rateLimitedJson(byIp.retryAfterSec);
  const byEmail = peekRateLimit(loginEmailKey(email), 8, LOGIN_WINDOW_MS);
  if (!byEmail.ok) return rateLimitedJson(byEmail.retryAfterSec);
  return null;
}

export function recordLoginAttempt(request: Request, email: string) {
  const ip = clientKeyFromRequest(request);
  recordRateLimitHit(`staff-login-ip:${ip}`, LOGIN_WINDOW_MS);
  recordRateLimitHit(loginEmailKey(email), LOGIN_WINDOW_MS);
}

export function clearLoginRateLimit(email: string) {
  clearRateLimit(loginEmailKey(email));
}

function lockActive(key: string) {
  const bucket = locks().get(key);
  if (!bucket) return false;
  if (bucket.lockedUntil > Date.now()) return true;
  if (bucket.lockedUntil && bucket.lockedUntil <= Date.now()) locks().delete(key);
  return false;
}

function addLoginFailure(key: string, limit: number) {
  const current = locks().get(key) || { fails: 0, lockedUntil: 0 };
  current.fails += 1;
  if (current.fails >= limit) {
    current.lockedUntil = Date.now() + LOCK_MS;
    current.fails = 0;
  }
  locks().set(key, current);
}

export function isLoginLocked(email: string, ip: string) {
  const clean = email.trim().toLowerCase();
  return lockActive(`${clean}|${ip}`) || lockActive(`email:${clean}`);
}

export function registerLoginFailure(email: string, ip: string) {
  const clean = email.trim().toLowerCase();
  addLoginFailure(`${clean}|${ip}`, FAIL_LIMIT);
  addLoginFailure(`email:${clean}`, EMAIL_FAIL_LIMIT);
}

export function clearLoginFailures(email: string, ip: string) {
  const clean = email.trim().toLowerCase();
  locks().delete(`${clean}|${ip}`);
  locks().delete(`email:${clean}`);
}

export function lockedJson() {
  return NextResponse.json(
    { ok: false, error: "Too many failed sign-ins. Try again later." },
    { status: 429, headers: { "Retry-After": String(Math.ceil(LOCK_MS / 1000)) } },
  );
}

/** Constant minimum delay so timing oracles are harder. */
export async function loginDelayPad(startedAt: number, minMs = 350) {
  const wait = Math.max(0, minMs - (Date.now() - startedAt));
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
}

export function readCsrfHeader(request: Request) {
  return request.headers.get("x-csrf-token")?.trim() || "";
}
