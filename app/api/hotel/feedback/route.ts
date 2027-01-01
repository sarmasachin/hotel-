import { NextResponse } from "next/server";
import { getDemoHotel } from "@/lib/hotel-store";
import { addHotelFeedback } from "@/lib/hotel-feedback";
import { badRequestJson, roomNotFoundJson, unlockDeniedJson } from "@/lib/hotel-fail";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { assertStayActive } from "@/lib/hotel-stay";
import { assertUnlockSession, revokeUnlockSession } from "@/lib/hotel-unlock";

export async function POST(request: Request) {
  let body: {
    slug?: string;
    token?: string;
    unlockSession?: string;
    rating?: number;
    comment?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequestJson();
  }

  const slug = body.slug?.trim().toLowerCase() || "";
  const token = body.token?.trim() || "";
  const unlockSession = body.unlockSession?.trim() || "";
  const rating = Number(body.rating);
  const comment = (body.comment || "").trim();
  if (!slug || !token) return roomNotFoundJson();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ ok: false, error: "Choose a rating from 1 to 5." }, { status: 400 });
  }
  if (comment.length > 240) {
    return NextResponse.json({ ok: false, error: "Comment must be 240 characters or less." }, { status: 400 });
  }

  const hotel = getDemoHotel(slug, token);
  if (!hotel) return roomNotFoundJson();
  if (hotel.qrPaused) {
    if (unlockSession) revokeUnlockSession(unlockSession);
    return NextResponse.json({ ok: false, error: "This room QR is temporarily paused. Please contact reception." }, { status: 403 });
  }
  const stay = assertStayActive(hotel);
  if (!stay.ok) {
    if (unlockSession) revokeUnlockSession(unlockSession);
    return NextResponse.json({ ok: false, error: stay.error, stayPhase: stay.phase }, { status: 403 });
  }
  const unlock = assertUnlockSession(unlockSession, slug, token);
  if (!unlock.ok || unlock.stayId !== hotel.stayId) return unlockDeniedJson();

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`hotel-feedback:${ip}:${slug}:${token}`, 8, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const saved = addHotelFeedback({
    slug,
    stayId: hotel.stayId,
    roomLabel: hotel.roomLabel,
    rating,
    comment,
  });
  if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 409 });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
