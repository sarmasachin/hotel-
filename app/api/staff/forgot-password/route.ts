import { NextResponse } from "next/server";
import { friendlyAppError } from "@/lib/app-error";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { startStaffPasswordReset } from "@/lib/staff-password-reset";
import { staffAuthReady } from "@/lib/staff-auth";
import { assertSameOrigin, loginDelayPad, sameOriginFailedJson } from "@/lib/staff-guard";

const MAX_BODY = 4000;

export async function POST(request: Request) {
  const started = Date.now();
  if (!assertSameOrigin(request)) {
    await loginDelayPad(started);
    return sameOriginFailedJson();
  }
  if (!staffAuthReady()) {
    await loginDelayPad(started);
    return NextResponse.json(
      { ok: false, error: "Login service is temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }

  const length = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(length) && length > MAX_BODY) {
    await loginDelayPad(started);
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 413 });
  }

  let body: { email?: string; companyWebsite?: string };
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) {
      await loginDelayPad(started);
      return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 413 });
    }
    body = JSON.parse(raw) as typeof body;
  } catch {
    await loginDelayPad(started);
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  if (typeof body.companyWebsite === "string" && body.companyWebsite.trim()) {
    await loginDelayPad(started);
    return NextResponse.json(
      { ok: true, message: "If that email is registered, an OTP was sent." },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const email = typeof body.email === "string" ? body.email : "";
  const ip = clientKeyFromRequest(request);
  const byIp = checkRateLimit(`staff-reset-ip:${ip}`, 8, 15 * 60 * 1000);
  if (!byIp.ok) {
    await loginDelayPad(started);
    return rateLimitedJson(byIp.retryAfterSec);
  }
  const byEmail = checkRateLimit(`staff-reset-email:${email.trim().toLowerCase() || "unknown"}`, 5, 60 * 60 * 1000);
  if (!byEmail.ok) {
    await loginDelayPad(started);
    return rateLimitedJson(byEmail.retryAfterSec);
  }

  const result = await startStaffPasswordReset(email);
  await loginDelayPad(started);
  if (!result.ok) {
    const status = result.error.includes("not configured") || result.error.includes("Could not send") ? 503 : 400;
    return NextResponse.json(
      { ok: false, error: friendlyAppError(result.error, status), fields: "fields" in result ? result.fields : undefined },
      { status },
    );
  }
  return NextResponse.json(
    { ok: true, message: result.message },
    { headers: { "Cache-Control": "no-store" } },
  );
}
