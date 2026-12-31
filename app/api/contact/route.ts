import { NextResponse } from "next/server";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import {
  isContactHoneypot,
  notifyLandingContact,
  saveLandingContact,
  validateLandingContact,
  type LandingContactInput,
} from "@/lib/landing-contact";
import { assertSameOrigin, sameOriginFailedJson } from "@/lib/staff-guard";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`landing-contact:${ip}`, 5, 15 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  let body: LandingContactInput;
  try {
    body = (await request.json()) as LandingContactInput;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  if (isContactHoneypot(body)) {
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  const checked = validateLandingContact(body);
  if (!checked.ok) {
    return NextResponse.json(
      { ok: false, error: checked.error, fields: checked.fields },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const emailLimited = checkRateLimit(`landing-contact-email:${checked.value.email}`, 5, 60 * 60 * 1000);
  if (!emailLimited.ok) return rateLimitedJson(emailLimited.retryAfterSec);

  try {
    const saved = saveLandingContact(checked.value);
    try {
      await notifyLandingContact(saved);
    } catch (error) {
      console.error("[landing-contact] Saved, but email failed.", error instanceof Error ? error.message : "unknown");
    }
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { ok: false, error: "The message could not be saved. Try again." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
