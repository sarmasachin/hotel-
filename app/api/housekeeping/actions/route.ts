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
    return NextResponse.json({ ok: false, error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  if (!staffCanUseHousekeeping(session)) {
    return NextResponse.json({ ok: false, error: "You don't have permission to access housekeeping." }, { status: 403 });
  }
  if (!assertStaffCsrf(session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; token?: string; housekeeping?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  if (!staffCanUseHotelSlug(session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!token || !getDemoHotel(slug, token)) {
    return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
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
