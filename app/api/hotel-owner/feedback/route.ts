import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { listHotelFeedback } from "@/lib/hotel-feedback";
import {
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHotelOwner,
} from "@/lib/staff-auth";
import { staffClientMeta } from "@/lib/staff-guard";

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

export async function GET(request: Request) {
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
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong hotel." }, { status: 403 });
  }
  const feedback = listHotelFeedback(slug).map((row) => ({
    id: row.id,
    roomLabel: row.roomLabel,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.createdAt,
  }));
  return NextResponse.json({ ok: true, feedback }, { headers: { "Cache-Control": "no-store" } });
}
