import { NextResponse } from "next/server";
import { signupHotelOwner } from "@/lib/hotel-owner-signup";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { assertSameOrigin, sameOriginFailedJson } from "@/lib/staff-guard";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`hotel-signup:${ip}`, 8, 60 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  let body: {
    ownerName?: string;
    email?: string;
    password?: string;
    hotelName?: string;
    slug?: string;
    reception?: string;
    phone?: string;
    address?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const result = signupHotelOwner(body);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error, fields: "fields" in result ? result.fields : undefined },
      { status: 400 },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      hotel: result.hotel,
      owner: result.owner,
      staff: result.staff,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
