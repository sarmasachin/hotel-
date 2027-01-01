import { getDemoHotel } from "@/lib/hotel-store";
import { withHotelMenuPhotos } from "@/lib/hotel-menu-photos";
import { badRequestJson, roomNotFoundJson, unlockDeniedJson } from "@/lib/hotel-fail";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitedJson,
} from "@/lib/hotel-rate-limit";
import { assertStayActive } from "@/lib/hotel-stay";
import { assertUnlockSession, revokeUnlockSession } from "@/lib/hotel-unlock";

export async function POST(request: Request) {
  let body: { slug?: string; token?: string; unlockSession?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequestJson();
  }

  const slug = body.slug?.trim() || "";
  const token = body.token?.trim() || "";
  const unlockSession = body.unlockSession?.trim() || "";
  if (!slug || !token) return roomNotFoundJson();

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`private:${ip}:${slug}:${token}`, 30, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const hotel = getDemoHotel(slug, token);
  // Point 4: wrong/missing token → same empty 404, never a hotel body
  if (!hotel) return roomNotFoundJson();
  if (hotel.qrPaused) {
    if (unlockSession) revokeUnlockSession(unlockSession);
    return Response.json({ ok: false, error: "This room QR is temporarily paused. Please contact reception." }, { status: 403 });
  }

  const stay = assertStayActive(hotel);
  if (!stay.ok) {
    if (unlockSession) revokeUnlockSession(unlockSession);
    return Response.json({ ok: false, error: stay.error, stayPhase: stay.phase }, { status: 403 });
  }

  const unlock = assertUnlockSession(unlockSession, slug, token);
  if (!unlock.ok) return unlockDeniedJson();
  if (unlock.stayId !== hotel.stayId) {
    revokeUnlockSession(unlockSession);
    return unlockDeniedJson();
  }

  // Point 3+4: only this room, only when unlock is valid
  return Response.json({
    ok: true,
    hotel: { ...hotel, serviceItems: withHotelMenuPhotos(slug, hotel.serviceItems) },
  });
}
