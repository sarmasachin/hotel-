import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { friendlyAppError } from "@/lib/app-error";
import { startHotelOwnerSignup } from "@/lib/hotel-owner-signup";
import {
  guardSignupEmail,
  guardSignupRequest,
  readSignupJson,
  signupHoneypotHit,
} from "@/lib/signup-guard";
import { getStaffSessionCookieName, readStaffSession } from "@/lib/staff-auth";
import { loginDelayPad, staffClientMeta } from "@/lib/staff-guard";

export async function POST(request: Request) {
  const started = Date.now();
  const jar = await cookies();
  if (readStaffSession(jar.get(getStaffSessionCookieName())?.value, { ...staffClientMeta(request), touch: false })) {
    return NextResponse.json(
      { ok: false, error: "You are already signed in. Please sign out before creating a new account." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }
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
