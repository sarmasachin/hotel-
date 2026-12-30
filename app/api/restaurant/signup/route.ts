import { NextResponse } from "next/server";
import { signupRestaurantOwner } from "@/lib/restaurant-owner-signup";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { assertSameOrigin, sameOriginFailedJson } from "@/lib/staff-guard";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`restaurant-signup:${ip}`, 8, 60 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  let body: {
    ownerName?: string;
    email?: string;
    password?: string;
    restaurantName?: string;
    slug?: string;
    upiId?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const result = signupRestaurantOwner(body);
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
