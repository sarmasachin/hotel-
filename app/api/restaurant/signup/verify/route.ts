import { NextResponse } from "next/server";
import { finishRestaurantOwnerSignup } from "@/lib/restaurant-owner-signup";
import { guardSignupRequest, readSignupJson } from "@/lib/signup-guard";
import { loginDelayPad } from "@/lib/staff-guard";

export async function POST(request: Request) {
  const started = Date.now();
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
