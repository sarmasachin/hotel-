import { NextResponse } from "next/server";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { assertSameOrigin, loginDelayPad, sameOriginFailedJson } from "@/lib/staff-guard";

const MAX_BODY = 8000;

export function signupHoneypotHit(body: { companyWebsite?: unknown }) {
  return typeof body.companyWebsite === "string" && body.companyWebsite.trim().length > 0;
}

export async function guardSignupRequest(request: Request, started: number, venue: "hotel" | "restaurant") {
  if (!assertSameOrigin(request)) {
    await loginDelayPad(started);
    return { ok: false as const, response: sameOriginFailedJson() };
  }
  const length = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(length) && length > MAX_BODY) {
    await loginDelayPad(started);
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Something looked incomplete. Please check your details and try again." },
        { status: 413 },
      ),
    };
  }
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`${venue}-signup:${ip}`, 8, 60 * 60 * 1000);
  if (!limited.ok) {
    await loginDelayPad(started);
    return { ok: false as const, response: rateLimitedJson(limited.retryAfterSec) };
  }
  return { ok: true as const, ip };
}

export function guardSignupEmail(email: string) {
  const limited = checkRateLimit(`signup-email:${email.trim().toLowerCase()}`, 3, 24 * 60 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);
  return null;
}

export async function readSignupJson<T>(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY) return { ok: false as const };
  try {
    return { ok: true as const, body: JSON.parse(raw) as T };
  } catch {
    return { ok: false as const };
  }
}
