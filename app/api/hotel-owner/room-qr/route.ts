import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { hotels, persistCustomHotel } from "@/lib/hotel-store";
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

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Your session has expired. Please sign in again." },
      { status: 401 },
    );
  }
  if (!staffCanUseHotelOwner(session)) {
    return NextResponse.json(
      { ok: false, error: "You don't have permission to manage room QR codes." },
      { status: 403 },
    );
  }
  if (!assertStaffCsrf(session, readCsrfHeader(request))) {
    return NextResponse.json(
      { ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." },
      { status: 403 },
    );
  }

  let body: { slug?: string; token?: string; qrPaused?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Something looked incomplete. Please check your details and try again." },
      { status: 400 },
    );
  }

  const slug = (body.slug?.trim() || session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  if (slug !== session.slug) {
    return NextResponse.json(
      { ok: false, error: "This property is not available in your account. Please select your hotel again." },
      { status: 403 },
    );
  }
  if (!token || typeof body.qrPaused !== "boolean") {
    return NextResponse.json({ ok: false, error: "Please select a valid room QR action." }, { status: 400 });
  }

  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found." }, { status: 404 });
  }
  const room = found.rooms.find((entry) => entry.roomToken === token);
  if (!room) {
    return NextResponse.json({ ok: false, error: "Room not found. Please refresh and try again." }, { status: 404 });
  }

  room.qrPaused = body.qrPaused;
  persistCustomHotel(slug);
  const unlocksRevoked = body.qrPaused ? revokeUnlocksForRoom(slug, room.roomToken) : 0;

  recordHotelAudit({
    slug,
    actorEmail: session.email,
    actorRole: session.role,
    action: body.qrPaused ? "room.qr_pause" : "room.qr_enable",
    summary: `${room.roomLabel}: QR code ${body.qrPaused ? "paused" : "enabled"}`,
    meta: { room: room.room, qrPaused: body.qrPaused, unlocksRevoked },
  });

  return NextResponse.json(
    {
      ok: true,
      roomToken: room.roomToken,
      roomLabel: room.roomLabel,
      qrPaused: room.qrPaused === true,
      unlocksRevoked,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
