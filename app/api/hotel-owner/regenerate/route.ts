import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { regenerateRoomToken } from "@/lib/hotel-rooms-admin";
import { getDemoHotel } from "@/lib/hotel-store";
import { revokeUnlocksForRoom } from "@/lib/hotel-unlock";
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

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Hotel owner access required." : "Sign in required.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }

  let body: { slug?: string; token?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong hotel." }, { status: 403 });
  }
  if (!token) {
    return NextResponse.json({ ok: false, error: "Room token required." }, { status: 400 });
  }
  if (!getDemoHotel(slug, token)) {
    return NextResponse.json({ ok: false, error: "Room not found." }, { status: 404 });
  }

  const revoked = revokeUnlocksForRoom(slug, token);
  const result = regenerateRoomToken(slug, token);
  if (!result) {
    return NextResponse.json({ ok: false, error: "Could not regenerate room QR." }, { status: 404 });
  }

  return NextResponse.json(
    {
      ok: true,
      room: result.room,
      roomLabel: result.roomLabel,
      oldToken: result.oldToken,
      newToken: result.newToken,
      stayId: result.stayId,
      wifiName: result.wifiName,
      wifiPassword: result.wifiPassword,
      unlocksRevoked: revoked,
      qrPath: `/${slug}/room?t=${encodeURIComponent(result.newToken)}`,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
