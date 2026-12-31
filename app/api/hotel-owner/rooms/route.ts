import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  addHotelRoom,
  deleteHotelRoom,
  updateHotelRoom,
} from "@/lib/hotel-rooms-admin";
import { bulkAddHotelRooms } from "@/lib/hotel-room-bulk";
import { ownerRoomPayload } from "@/lib/hotel-owner-room-payload";
import { hotels, listHotelOwnerRooms } from "@/lib/hotel-store";
import { revokeUnlocksForRoom } from "@/lib/hotel-unlock";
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

  const property = listHotelOwnerRooms(slug);
  const stored = hotels()[slug];
  if (!property || !stored) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  return NextResponse.json(
    {
      ok: true,
      hotel: {
        ...property,
        rooms: stored.rooms.map((room) => ownerRoomPayload(slug, room)),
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

export async function POST(request: Request) {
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
    action?: string;
    room?: string;
    roomLabel?: string;
    roomType?: string;
    floor?: string;
    maxGuests?: string | number;
    bedType?: string;
    nightlyRate?: string | number;
    from?: string;
    to?: string;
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

  if (body.action === "bulk") {
    const bulk = bulkAddHotelRooms(slug, body);
    if (!bulk.ok) return NextResponse.json({ ok: false, error: bulk.error }, { status: 400 });
    return NextResponse.json(
      { ok: true, rooms: bulk.rooms, skipped: bulk.skipped },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const result = addHotelRoom(slug, body);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, room: result.room }, { headers: { "Cache-Control": "no-store" } });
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
    token?: string;
    room?: string;
    roomLabel?: string;
    roomType?: string;
    floor?: string;
    maxGuests?: string | number;
    bedType?: string;
    roomStatus?: string;
    nightlyRate?: string | number | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!token) {
    return NextResponse.json({ ok: false, error: "Please select a room and try again." }, { status: 400 });
  }
  if (
    typeof body.room !== "string" &&
    typeof body.roomLabel !== "string" &&
    typeof body.roomType !== "string" &&
    typeof body.floor !== "string" &&
    body.maxGuests === undefined &&
    typeof body.bedType !== "string" &&
    typeof body.roomStatus !== "string" &&
    body.nightlyRate === undefined
  ) {
    return NextResponse.json({ ok: false, error: "No changes to save yet. Please update a field first." }, { status: 400 });
  }

  const result = updateHotelRoom(slug, token, body);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, room: result.room }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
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

  let body: { slug?: string; token?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!token) {
    return NextResponse.json({ ok: false, error: "Please select a room and try again." }, { status: 400 });
  }

  const result = deleteHotelRoom(slug, token);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  const unlocksRevoked = revokeUnlocksForRoom(slug, token);
  return NextResponse.json(
    { ...result, unlocksRevoked },
    { headers: { "Cache-Control": "no-store" } },
  );
}
