import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { createOwnerHotel, deleteOwnerHotel, listOwnerHotels, switchOwnerHotel, updateOwnerHotel } from "@/lib/hotel-owner-hotels";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  setStaffSessionSlug,
  staffCanUseHotelOwner,
  staffHomeSlugForEmail,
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
  const sealed = jar.get(getStaffSessionCookieName())?.value;
  const session = readStaffSession(sealed, { ip: meta.ip, userAgent: meta.userAgent });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseHotelOwner(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session, sealed };
}

function ownerHomeSlug(email: string, sessionSlug: string) {
  return staffHomeSlugForEmail(email) || sessionSlug.trim().toLowerCase();
}

export async function GET(request: Request) {
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  const home = ownerHomeSlug(auth.session.email, auth.session.slug);
  const hotels = listOwnerHotels(auth.session.email, home);
  return NextResponse.json(
    { ok: true, hotels, activeSlug: auth.session.slug, homeSlug: home },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: {
    action?: string;
    name?: string;
    slug?: string;
    reception?: string;
    phone?: string;
    address?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const action = (body.action || "").trim();
  if (action === "create") {
    const home = ownerHomeSlug(auth.session.email, auth.session.slug);
    const result = createOwnerHotel({
      ownerEmail: auth.session.email,
      homeSlug: home,
      name: body.name,
      slug: body.slug,
      reception: body.reception,
      phone: body.phone,
      address: body.address,
    });
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    recordHotelAudit({
      slug: result.hotel.slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "hotel.create",
      summary: `Created hotel ${result.hotel.name}`,
      meta: { hotel: result.hotel.slug },
    });
    if (home !== result.hotel.slug) {
      recordHotelAudit({
        slug: home,
        actorEmail: auth.session.email,
        actorRole: auth.session.role,
        action: "hotel.create",
        summary: `Created hotel ${result.hotel.name}`,
        meta: { hotel: result.hotel.slug },
      });
    }
    return NextResponse.json(
      {
        ok: true,
        hotel: result.hotel,
        staff: result.staff,
        hotels: listOwnerHotels(auth.session.email, home),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "update") {
    const home = ownerHomeSlug(auth.session.email, auth.session.slug);
    const result = updateOwnerHotel({
      ownerEmail: auth.session.email,
      homeSlug: home,
      slug: body.slug,
      name: body.name,
      reception: body.reception,
      phone: body.phone,
      address: body.address,
    });
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    recordHotelAudit({
      slug: result.hotel.slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "hotel.update",
      summary: `Updated hotel ${result.hotel.name}`,
      meta: { hotel: result.hotel.slug },
    });
    return NextResponse.json(
      { ok: true, hotel: result.hotel, hotels: listOwnerHotels(auth.session.email, home) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "switch") {
    const home = ownerHomeSlug(auth.session.email, auth.session.slug);
    const result = switchOwnerHotel(auth.session.email, home, body.slug || "");
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    const switched = setStaffSessionSlug(auth.sealed, result.slug);
    if (!switched) return NextResponse.json({ ok: false, error: "Your session has expired. Please sign in again." }, { status: 401 });
    recordHotelAudit({
      slug: result.slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "hotel.switch",
      summary: `Switched hotel to ${result.slug}`,
      meta: { hotel: result.slug },
    });
    return NextResponse.json(
      { ok: true, slug: result.slug, hotels: listOwnerHotels(auth.session.email, home) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "delete") {
    const home = ownerHomeSlug(auth.session.email, auth.session.slug);
    const result = deleteOwnerHotel(auth.session.email, home, body.slug || "");
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    if (auth.session.slug === result.slug) {
      const switched = setStaffSessionSlug(auth.sealed, home);
      if (!switched) return NextResponse.json({ ok: false, error: "Your session has expired. Please sign in again." }, { status: 401 });
    }
    recordHotelAudit({
      slug: home,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "hotel.delete",
      summary: `Deleted hotel ${result.slug}`,
      meta: { hotel: result.slug },
    });
    return NextResponse.json(
      { ok: true, slug: home, hotels: listOwnerHotels(auth.session.email, home) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json({ ok: false, error: "We couldn't complete this hotel action. Please refresh and try again." }, { status: 400 });
}
