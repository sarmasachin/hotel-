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
        error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const settings = getHotelSettings(slug);
  const billing = getHotelBillingSettings(slug);
  if (!settings || !billing) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found. Please refresh and try again." }, { status: 404 });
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
        error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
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
    prepTimeLabel?: string;
    disabledServices?: string[];
    roomRates?: Partial<Record<string, unknown>>;
    gstPercent?: unknown;
    gstin?: unknown;
    upiId?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }

  const settings = updateHotelSettings(slug, {
    name: body.name,
    reception: body.reception,
    phone: body.phone,
    address: body.address,
    roomServiceOpen: body.roomServiceOpen,
    checkInTime: body.checkInTime,
    checkOutTime: body.checkOutTime,
    prepTimeLabel: body.prepTimeLabel,
    disabledServices: body.disabledServices,
  });
  if (!settings) {
    return NextResponse.json(
      { ok: false, error: "Please enter valid hotel details and valid check-in / check-out times." },
      { status: 400 },
    );
  }
  const billing = updateHotelBillingSettings(slug, {
    roomRates: body.roomRates,
    gstPercent: body.gstPercent,
    gstin: body.gstin,
    upiId: body.upiId,
  });
  if (!billing) {
    return NextResponse.json(
      { ok: false, error: "Room rates must be between ₹500 and ₹2,00,000, GST between 0% and 28%, GSTIN 15 characters, and UPI ID like name@upi (or leave blank)." },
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
