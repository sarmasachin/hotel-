import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { sendWelcomeEmail } from "@/lib/auth-mail";
import { finishRestaurantOwnerSignup } from "@/lib/restaurant-owner-signup";
import { guardSignupRequest, readSignupJson } from "@/lib/signup-guard";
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
  const guarded = await guardSignupRequest(request, started, "restaurant");
  if (!guarded.ok) return guarded.response;

  const parsed = await readSignupJson<{ email?: string; code?: string }>(request);
  if (!parsed.ok) {
    await loginDelayPad(started);
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const result = finishRestaurantOwnerSignup(
    typeof parsed.body.email === "string" ? parsed.body.email : "",
    typeof parsed.body.code === "string" ? parsed.body.code : "",
  );
  await loginDelayPad(started);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error, fields: "fields" in result ? result.fields : undefined },
      { status: 400 },
    );
  }
  startWelcome(result.owner.email, result.owner.name, result.restaurant.name, "restaurant", result.restaurant.slug);
  return NextResponse.json(
    {
      ok: true,
      restaurant: result.restaurant,
      owner: result.owner,
      staff: result.staff,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

function startWelcome(to: string, ownerName: string, venueName: string, venueType: "restaurant", slug: string) {
  void sendWelcomeEmail({ to, ownerName, venueName, venueType, slug }).catch(() => {
    // Welcome email is non-blocking so verified signup always completes.
  });
}
