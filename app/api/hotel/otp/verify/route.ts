import { getDemoHotel } from "@/lib/hotel-store";
import { badRequestJson, roomNotFoundJson, unlockDeniedJson } from "@/lib/hotel-fail";
import { verifyOtp, type OtpPurpose } from "@/lib/hotel-otp";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitedJson,
} from "@/lib/hotel-rate-limit";
import { assertStayActive } from "@/lib/hotel-stay";
import { assertUnlockSession, createUnlockSession, revokeUnlockSession } from "@/lib/hotel-unlock";

export async function POST(request: Request) {
  let body: {
    slug?: string;
    token?: string;
    purpose?: OtpPurpose;
    code?: string;
    unlockSession?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequestJson();
  }

  const slug = body.slug?.trim() || "";
  const token = body.token?.trim() || "";
  const purpose = body.purpose === "order" ? "order" : "checkin";
  const code = body.code?.trim() || "";
  if (!slug || !token) return roomNotFoundJson();

  // Point 5: rate-limit OTP verify guesses
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`otp-verify:${ip}:${slug}:${token}`, 10, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const hotel = getDemoHotel(slug, token);
  if (!hotel) return roomNotFoundJson();
  if (hotel.qrPaused) {
    if (body.unlockSession) revokeUnlockSession(body.unlockSession);
    return Response.json({ ok: false, error: "This room QR is temporarily paused. Please contact reception." }, { status: 403 });
  }

  const stay = assertStayActive(hotel);
  if (!stay.ok) {
    if (body.unlockSession) revokeUnlockSession(body.unlockSession);
    return Response.json({ ok: false, error: stay.error, stayPhase: stay.phase }, { status: 403 });
  }

  if (purpose === "order") {
    const sessionId = body.unlockSession?.trim() || "";
    const unlock = assertUnlockSession(sessionId, slug, token);
    if (!unlock.ok) return unlockDeniedJson();
    if (unlock.stayId !== hotel.stayId) {
      revokeUnlockSession(sessionId);
      return unlockDeniedJson();
    }
  }

  if (!/^\d{6}$/.test(code)) {
    return Response.json({ ok: false, error: "Please enter the 6-digit code." }, { status: 400 });
  }

  const result = verifyOtp(slug, token, purpose, code);
  if (!result.ok) return Response.json({ ok: false, error: result.error }, { status: 400 });

  const unlockSession =
    purpose === "checkin" ? createUnlockSession(slug, token, hotel.stayId) : undefined;

  return Response.json({
    ok: true,
    stayId: hotel.stayId,
    unlockSession,
  });
}
