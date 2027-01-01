import { getDemoHotel } from "@/lib/hotel-store";
import { badRequestJson, roomNotFoundJson, unlockDeniedJson } from "@/lib/hotel-fail";
import { createOtp, matchBookingContact, type OtpPurpose } from "@/lib/hotel-otp";
import { maskEmail } from "@/lib/demo-hotel";
import { sendHotelOtpEmail } from "@/lib/hotel-mail";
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
    unlockSession?: string;
    contact?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequestJson();
  }

  const slug = body.slug?.trim() || "";
  const token = body.token?.trim() || "";
  const purpose = body.purpose === "order" ? "order" : "checkin";
  if (!slug || !token) return roomNotFoundJson();

  // Point 5: rate-limit verify/OTP requests (per IP + room token)
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`otp-send:${ip}:${slug}:${token}`, 5, 10 * 60 * 1000);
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

  if (purpose === "checkin") {
    const matched = matchBookingContact(typeof body.contact === "string" ? body.contact : "", hotel);
    if (!matched.ok) {
      return Response.json({ ok: false, error: matched.error }, { status: 400 });
    }

    // OTP temporarily disabled for check-in: unlock directly when email or mobile matches booking.
    const unlockSession = createUnlockSession(slug, token, hotel.stayId);
    return Response.json({
      ok: true,
      verified: true,
      stayId: hotel.stayId,
      unlockSession,
    });

    /* --- OTP check-in flow (commented out — restore when enabling OTP later) ---
    const code = createOtp(slug, token, purpose, hotel.guestEmail);
    const mail = await sendHotelOtpEmail(hotel.guestEmail, code, purpose, hotel.name);
    return Response.json({
      ok: true,
      emailedTo: maskEmail(hotel.guestEmail),
      mailSent: mail.sent,
      stayId: hotel.stayId,
      demoCode: mail.sent || process.env.NODE_ENV === "production" ? undefined : code,
    });
    --- End OTP check-in flow --- */
  }

  const sessionId = body.unlockSession?.trim() || "";
  const unlock = assertUnlockSession(sessionId, slug, token);
  if (!unlock.ok) return unlockDeniedJson();
  if (unlock.stayId !== hotel.stayId) {
    revokeUnlockSession(sessionId);
    return unlockDeniedJson();
  }

  const code = createOtp(slug, token, purpose, hotel.guestEmail);
  const mail = await sendHotelOtpEmail(hotel.guestEmail, code, purpose, hotel.name);

  return Response.json({
    ok: true,
    emailedTo: maskEmail(hotel.guestEmail),
    mailSent: mail.sent,
    stayId: hotel.stayId,
    demoCode: mail.sent ? undefined : code,
  });
}
