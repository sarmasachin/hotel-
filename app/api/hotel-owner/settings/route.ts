import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getHotelSettings, updateHotelSettings } from "@/lib/hotel-store";
import { getHotelBillingSettings, updateHotelBillingSettings } from "@/lib/hotel-billing-settings";
import { recordHotelAudit } from "@/lib/hotel-audit";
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
  const settings = getHotelSettings(slug);
  const billing = getHotelBillingSettings(slug);
  if (!settings || !billing) {
    return NextResponse.json({ ok: false, error: "Hotel not found." }, { status: 404 });
  }
  return NextResponse.json(
    { ok: true, settings: { ...settings, ...billing } },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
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

  let body: {
    slug?: string;
    name?: string;
    reception?: string;
    phone?: string;
    address?: string;
    roomServiceOpen?: boolean;
    checkInTime?: string;
    checkOutTime?: string;
    roomRates?: Partial<Record<string, unknown>>;
    gstPercent?: unknown;
    gstin?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong hotel." }, { status: 403 });
  }

  const settings = updateHotelSettings(slug, {
    name: body.name,
    reception: body.reception,
    phone: body.phone,
    address: body.address,
    roomServiceOpen: body.roomServiceOpen,
    checkInTime: body.checkInTime,
    checkOutTime: body.checkOutTime,
  });
  if (!settings) {
    return NextResponse.json(
      { ok: false, error: "Enter valid hotel profile values and times as HH:MM." },
      { status: 400 },
    );
  }
  const billing = updateHotelBillingSettings(slug, {
    roomRates: body.roomRates,
    gstPercent: body.gstPercent,
    gstin: body.gstin,
  });
  if (!billing) {
    return NextResponse.json(
      { ok: false, error: "Enter room rates from ₹500 to ₹200000, GST 0 to 28, and a 15-character GSTIN or blank." },
      { status: 400 },
    );
  }
  recordHotelAudit({
    slug,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "settings.update",
    summary: `Updated control settings · room service ${settings.roomServiceOpen ? "open" : "closed"}`,
    meta: { roomServiceOpen: settings.roomServiceOpen },
  });
  return NextResponse.json(
    { ok: true, settings: { ...settings, ...billing } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
