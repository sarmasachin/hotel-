import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { getOwnerSettings, isValidUpiId, setOwnerSettings } from "@/lib/owner-settings";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseOwner,
} from "@/lib/staff-auth";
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
  if (!staffCanUseOwner(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

function settingsPayload(slug: string) {
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant) return null;
  return {
    slug,
    name: restaurant.name,
    upiId: restaurant.upiId,
    open: restaurant.open,
    gstPercent: restaurant.gstPercent,
    gstin: restaurant.gstin,
    openTime: getOwnerSettings(slug).openTime || "",
    closeTime: getOwnerSettings(slug).closeTime || "",
  };
}

export async function GET(request: Request) {
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  const settings = settingsPayload(slug);
  if (!settings) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, settings }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: {
    slug?: string;
    name?: string;
    upiId?: string;
    open?: boolean;
    gstPercent?: number;
    gstin?: string;
    openTime?: string;
    closeTime?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  const hasName = typeof body.name === "string";
  const hasUpi = typeof body.upiId === "string";
  const hasOpen = typeof body.open === "boolean";
  const hasGst = typeof body.gstPercent === "number";
  const hasGstin = typeof body.gstin === "string";
  const hasOpenTime = typeof body.openTime === "string";
  const hasCloseTime = typeof body.closeTime === "string";
  if (!hasName && !hasUpi && !hasOpen && !hasGst && !hasGstin && !hasOpenTime && !hasCloseTime) {
    return NextResponse.json({ ok: false, error: "No changes to save yet. Please update a field first." }, { status: 400 });
  }
  if (hasGst && (!Number.isFinite(body.gstPercent) || body.gstPercent! < 0 || body.gstPercent! > 28)) {
    return NextResponse.json({ ok: false, error: "GST must be between 0 and 28." }, { status: 400 });
  }
  if (hasGstin && body.gstin!.trim() && !/^[0-9A-Z]{15}$/i.test(body.gstin!.trim())) {
    return NextResponse.json({ ok: false, error: "GSTIN must be 15 characters." }, { status: 400 });
  }
  const timeOk = (value: string) => value === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if ((hasOpenTime && !timeOk(body.openTime!)) || (hasCloseTime && !timeOk(body.closeTime!))) {
    return NextResponse.json({ ok: false, error: "Please choose valid opening hours (for example, 10:00)." }, { status: 400 });
  }

  if (hasName) {
    const name = body.name!.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 60) {
      return NextResponse.json({ ok: false, error: "Name must be 2–60 characters." }, { status: 400 });
    }
  }
  if (hasUpi && !isValidUpiId(body.upiId!)) {
    return NextResponse.json(
      { ok: false, error: "Enter a valid UPI ID (example@upi)." },
      { status: 400 },
    );
  }

  setOwnerSettings(slug, {
    name: hasName ? body.name : undefined,
    upiId: hasUpi ? body.upiId : undefined,
    open: hasOpen ? body.open : undefined,
    gstPercent: hasGst ? body.gstPercent : undefined,
    gstin: hasGstin ? body.gstin : undefined,
    openTime: hasOpenTime ? body.openTime : undefined,
    closeTime: hasCloseTime ? body.closeTime : undefined,
  });

  const settings = settingsPayload(slug);
  return NextResponse.json({ ok: true, settings }, { headers: { "Cache-Control": "no-store" } });
}
