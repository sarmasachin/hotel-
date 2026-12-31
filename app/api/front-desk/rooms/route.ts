import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { listFrontDeskRooms } from "@/lib/hotel-store";
import { getStayPhase } from "@/lib/hotel-stay";
import {
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseFrontDesk,
} from "@/lib/staff-auth";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import { staffClientMeta } from "@/lib/staff-guard";

async function requireFrontDesk(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseFrontDesk(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

export async function GET(request: Request) {
  const auth = await requireFrontDesk(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Front desk access required." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }

  const property = listFrontDeskRooms(slug);
  if (!property) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  return NextResponse.json(
    {
      ok: true,
      hotel: {
        ...property,
        rooms: property.rooms.map((room) => ({
          ...room,
          stayPhase: getStayPhase(room),
        })),
      },
      staff: {
        name: auth.session.name,
        role: auth.session.role,
        email: auth.session.email,
        venue: auth.session.venue,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
