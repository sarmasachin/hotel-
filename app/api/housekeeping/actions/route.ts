import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { setRoomHousekeeping } from "@/lib/hotel-stays";
import { getDemoHotel } from "@/lib/hotel-store";
import { recordHotelAudit } from "@/lib/hotel-audit";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHousekeeping,
} from "@/lib/staff-auth";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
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
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  if (!staffCanUseHousekeeping(session)) {
    return NextResponse.json({ ok: false, error: "Housekeeping access required." }, { status: 403 });
  }
  if (!assertStaffCsrf(session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }

  let body: { slug?: string; token?: string; housekeeping?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  if (!staffCanUseHotelSlug(session, slug)) {
    return NextResponse.json({ ok: false, error: "Wrong hotel." }, { status: 403 });
  }
  if (!token || !getDemoHotel(slug, token)) {
    return NextResponse.json({ ok: false, error: "Room not found." }, { status: 404 });
  }

  const result = setRoomHousekeeping(slug, token, body.housekeeping);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }

  recordHotelAudit({
    slug,
    actorEmail: session.email,
    actorRole: session.role,
    action: "stay.set_housekeeping",
    summary: `${result.room.roomLabel}: housekeeping → ${result.room.housekeeping}`,
    meta: { token, housekeeping: String(result.room.housekeeping) },
  });

  return NextResponse.json(
    {
      ok: true,
      room: {
        roomLabel: result.room.roomLabel,
        roomToken: result.room.roomToken,
        housekeeping: result.room.housekeeping || "ready",
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
