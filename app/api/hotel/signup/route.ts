import { NextResponse } from "next/server";
import { friendlyAppError } from "@/lib/app-error";
import { startHotelOwnerSignup } from "@/lib/hotel-owner-signup";
import {
  guardSignupEmail,
  guardSignupRequest,
  readSignupJson,
  signupHoneypotHit,
} from "@/lib/signup-guard";
import { loginDelayPad } from "@/lib/staff-guard";

export async function POST(request: Request) {
  const started = Date.now();
  const guarded = await guardSignupRequest(request, started, "hotel");
  if (!guarded.ok) return guarded.response;

  const parsed = await readSignupJson<{
    ownerName?: string;
    email?: string;
    password?: string;
    hotelName?: string;
    slug?: string;
    reception?: string;
    phone?: string;
    address?: string;
    companyWebsite?: string;
  }>(request);
  if (!parsed.ok) {
    await loginDelayPad(started);
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  if (signupHoneypotHit(parsed.body)) {
    await loginDelayPad(started);
    return NextResponse.json(
      { ok: true, pending: true, email: String(parsed.body.email || "") },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const emailLimited = guardSignupEmail(typeof parsed.body.email === "string" ? parsed.body.email : "");
  if (emailLimited) {
    await loginDelayPad(started);
    return emailLimited;
  }

  const result = await startHotelOwnerSignup(parsed.body);
  await loginDelayPad(started);
  if (!result.ok) {
    const status = result.error.includes("not configured") || result.error.includes("Could not send") ? 503 : 400;
    return NextResponse.json(
      { ok: false, error: friendlyAppError(result.error, status), fields: "fields" in result ? result.fields : undefined },
      { status },
    );
  }
  return NextResponse.json(
    {
      ok: true,
      pending: true,
      email: result.email,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
