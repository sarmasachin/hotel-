import { NextResponse } from "next/server";
import { getDemoHotel, getHotelSettings } from "@/lib/hotel-store";
import { addHotelRoomRequest, cleanRoomRequestNote, parseHotelRoomRequestKind } from "@/lib/hotel-room-requests";
import { badRequestJson, roomNotFoundJson, unlockDeniedJson } from "@/lib/hotel-fail";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { assertStayActive } from "@/lib/hotel-stay";
import { assertUnlockSession, revokeUnlockSession } from "@/lib/hotel-unlock";

export async function POST(request: Request) {
  let body: { slug?: string; token?: string; unlockSession?: string; kind?: string; note?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequestJson();
  }
  const slug = body.slug?.trim().toLowerCase() || "";
  const token = body.token?.trim() || "";
  const unlockSession = body.unlockSession?.trim() || "";
  const kind = parseHotelRoomRequestKind(body.kind);
  const note = cleanRoomRequestNote(body.note);
  if (!slug || !token) return roomNotFoundJson();
  if (!kind) {
    return NextResponse.json(
      { ok: false, error: "Please choose a valid housekeeping or extra service option." },
      { status: 400 },
    );
  }

  const hotel = getDemoHotel(slug, token);
  if (!hotel) return roomNotFoundJson();
  if (hotel.qrPaused) {
    if (unlockSession) revokeUnlockSession(unlockSession);
    return NextResponse.json(
      { ok: false, error: "This room QR is temporarily paused. Please contact reception." },
      { status: 403 },
    );
  }
  const stay = assertStayActive(hotel);
  if (!stay.ok) {
    if (unlockSession) revokeUnlockSession(unlockSession);
    return NextResponse.json(
      { ok: false, error: stay.error, stayPhase: stay.phase },
      { status: 403 },
    );
  }
  const settings = getHotelSettings(slug);
  if (settings?.disabledServices?.includes(kind)) {
    return NextResponse.json(
      { ok: false, error: "This service is currently unavailable. Please contact reception." },
      { status: 400 },
    );
  }
  const unlock = assertUnlockSession(unlockSession, slug, token);
  if (!unlock.ok || unlock.stayId !== hotel.stayId) return unlockDeniedJson();

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`hotel-request:${ip}:${slug}:${token}`, 12, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const saved = addHotelRoomRequest({
    slug,
    stayId: hotel.stayId,
    roomLabel: hotel.roomLabel,
    kind,
    note,
  });
  if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 409 });
  return NextResponse.json({ ok: true, request: { id: saved.request.id, kind: saved.request.kind, note: saved.request.note || "" } }, { headers: { "Cache-Control": "no-store" } });
}
