import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getStaffSessionCookieName, readStaffSession } from "@/lib/staff-auth";
import { hotelSlugsForSession } from "@/lib/hotel-staff-access";
import { staffClientMeta } from "@/lib/staff-guard";

export async function GET(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) {
    return NextResponse.json({ ok: false, user: null }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(
    {
      ok: true,
      user: {
        email: session.email,
        role: session.role,
        slug: session.slug,
        name: session.name,
        venue: session.venue || "restaurant",
        hotelSlugs: session.venue === "hotel" ? hotelSlugsForSession(session) : [],
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
