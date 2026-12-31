import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getHotelPricingSettings, updateHotelPricingSettings } from "@/lib/hotel-pricing";
import { recordHotelAudit } from "@/lib/hotel-audit";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHotelOwner,
} from "@/lib/staff-auth";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireOwner(request: Request) {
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
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const pricing = getHotelPricingSettings(slug);
  if (!pricing) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, pricing }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  let body: { slug?: string; weekendPercent?: unknown; seasonalRates?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const pricing = updateHotelPricingSettings(slug, {
    weekendPercent: body.weekendPercent,
    seasonalRates: body.seasonalRates,
  });
  if (!pricing) {
    return NextResponse.json(
      { ok: false, error: "Please enter valid pricing rules (-50% to +200%) and valid start/end dates." },
      { status: 400 },
    );
  }
  recordHotelAudit({
    slug,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "pricing.update",
    summary: `Updated pricing rules · weekend ${pricing.weekendPercent}% · ${pricing.seasonalRates.length} seasonal rule(s)`,
  });
  return NextResponse.json({ ok: true, pricing }, { headers: { "Cache-Control": "no-store" } });
}
