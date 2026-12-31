import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { listHousekeepingRooms } from "@/lib/hotel-housekeeping-board";
import {
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHousekeeping,
} from "@/lib/staff-auth";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import { staffClientMeta } from "@/lib/staff-guard";

export async function GET(request: Request) {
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

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }

  const hotel = listHousekeepingRooms(slug);
  if (!hotel) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  return NextResponse.json(
    {
      ok: true,
      hotel,
      staff: { name: session.name, role: session.role, venue: session.venue },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
