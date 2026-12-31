import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { regenerateRoomToken } from "@/lib/hotel-rooms-admin";
import { getDemoHotel } from "@/lib/hotel-store";
import { badRequestJson, roomNotFoundJson } from "@/lib/hotel-fail";
import { revokeUnlocksForRoom } from "@/lib/hotel-unlock";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitedJson,
} from "@/lib/hotel-rate-limit";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHotelOwner,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireHotelOwner(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseHotelOwner(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

/**
 * Legacy regenerate path. Requires the hotel owner session.
 */
export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Hotel owner access required." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; token?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequestJson();
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  if (!slug || !token) return roomNotFoundJson();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`owner-regen:${ip}`, 10, 60 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  if (!getDemoHotel(slug, token)) return roomNotFoundJson();

  const revoked = revokeUnlocksForRoom(slug, token);
  const result = regenerateRoomToken(slug, token);
  if (!result) return roomNotFoundJson();

  return NextResponse.json({
    ok: true,
    room: result.room,
    roomLabel: result.roomLabel,
    oldToken: result.oldToken,
    newToken: result.newToken,
    stayId: result.stayId,
    wifiName: result.wifiName,
    wifiPassword: result.wifiPassword,
    unlocksRevoked: revoked,
    qrPath: `/${slug}/room?t=${result.newToken}`,
  });
}
