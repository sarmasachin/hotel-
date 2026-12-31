import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  cancelHotelBooking,
  createHotelBooking,
  listHotelSheet,
  updateHotelBooking,
} from "@/lib/hotel-bookings";
import { checkInHotelBooking } from "@/lib/hotel-booking-checkin";
import { hotelBookingConfirmation } from "@/lib/hotel-booking-confirm";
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

function authError(status: 401 | 403) {
  return NextResponse.json(
    { ok: false, error: status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again." },
    { status },
  );
}

export async function GET(request: Request) {
  const auth = await requireHotelOwner(request);
  if (!auth.ok) return authError(auth.status);
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const sheet = listHotelSheet(slug);
  if (!sheet) return NextResponse.json({ ok: false, error: "This hotel couldn't be found. Please refresh and try again." }, { status: 404 });
  return NextResponse.json({ ok: true, sheet }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireHotelOwner(request);
  if (!auth.ok) return authError(auth.status);
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: {
    slug?: string;
    action?: string;
    id?: string;
    roomToken?: string;
    guestName?: string;
    guestPhone?: string;
    guestEmail?: string;
    guestAge?: number;
    guestKind?: string;
    checkIn?: string;
    checkOut?: string;
    mealPlan?: string;
    persons?: number | string;
    extraService?: string;
    idNote?: string;
    advance?: number | string;
    cancelReason?: string;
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

  const action = body.action || "create";
  if (action === "create") {
    const result = createHotelBooking(slug, body);
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "booking.create",
      summary: `${result.booking.roomLabel}: booked ${result.booking.guestName} · ${result.booking.checkIn} to ${result.booking.checkOut}`,
    });
    const confirmation = await hotelBookingConfirmation(slug, result.booking);
    return NextResponse.json(
      { ok: true, booking: result.booking, confirmation: confirmation.notice },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const id = String(body.id || "").trim();
  if (!id) return NextResponse.json({ ok: false, error: "Please select a booking and try again." }, { status: 400 });

  if (action === "update") {
    const result = updateHotelBooking(slug, id, body);
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "booking.update",
      summary: `${result.booking.roomLabel}: booking updated · ${result.booking.checkIn} to ${result.booking.checkOut}`,
    });
    const confirmation = await hotelBookingConfirmation(slug, result.booking);
    return NextResponse.json(
      { ok: true, booking: result.booking, confirmation: confirmation.notice },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "check_in") {
    const result = checkInHotelBooking(slug, id, {
      name: body.guestName,
      phone: body.guestPhone,
      email: body.guestEmail,
      age: body.guestAge,
      kind: body.guestKind,
    });
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "booking.check_in",
      summary: `${result.booking.roomLabel}: checked in ${result.booking.guestName} from booking`,
    });
    return NextResponse.json({ ok: true, booking: result.booking }, { headers: { "Cache-Control": "no-store" } });
  }

  if (action === "cancel") {
    const result = cancelHotelBooking(slug, id, body.cancelReason);
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "booking.cancel",
      summary: `${result.booking.roomLabel}: booking cancelled for ${result.booking.guestName} · ${result.booking.cancelReason}`,
    });
    return NextResponse.json({ ok: true, booking: result.booking }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json({ ok: false, error: "We couldn't complete this booking action. Please refresh and try again." }, { status: 400 });
}
