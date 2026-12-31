import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { listHotelBillHistory } from "@/lib/hotel-bill-history";
import {
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHotelOwner,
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
  if (!staffCanUseHotelOwner(session)) {
    return NextResponse.json({ ok: false, error: "You don't have permission to access the hotel dashboard." }, { status: 403 });
  }
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const query = url.searchParams.get("q") || "";
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";
  const bills = listHotelBillHistory(slug, { query, from, to, limit: 200 });
  return NextResponse.json({ ok: true, bills }, { headers: { "Cache-Control": "no-store" } });
}
