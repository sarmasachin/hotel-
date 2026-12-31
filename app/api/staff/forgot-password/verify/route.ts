import { NextResponse } from "next/server";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { finishStaffPasswordReset } from "@/lib/staff-password-reset";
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

  let body: { email?: string; code?: string; password?: string; confirmPassword?: string };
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

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`staff-reset-verify:${ip}`, 12, 15 * 60 * 1000);
  if (!limited.ok) {
    await loginDelayPad(started);
    return rateLimitedJson(limited.retryAfterSec);
  }

  const result = finishStaffPasswordReset(body);
  await loginDelayPad(started);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error, fields: "fields" in result ? result.fields : undefined },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
