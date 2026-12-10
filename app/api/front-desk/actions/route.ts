import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  addStayGuest,
  checkInRoom,
  checkOutRoom,
  deleteStayGuest,
  extendRoomStay,
  getDemoHotel,
  maskEmail,
  maskGuestName,
  setRoomHousekeeping,
  updateRoomGuest,
  updateStayGuest,
  type StayGuest,
} from "@/lib/demo-hotel";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { canCheckInWithHousekeeping, formatHousekeepingStatus } from "@/lib/hotel-housekeeping";
import { getStayPhase } from "@/lib/hotel-stay";
import { revokeUnlocksForRoom } from "@/lib/hotel-unlock";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseFrontDesk,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

const ACTIONS = new Set([
  "extend_stay",
  "revoke_unlocks",
  "check_in",
  "check_out",
  "update_guest",
  "add_stay_guest",
  "update_stay_guest",
  "delete_stay_guest",
  "set_housekeeping",
]);

async function requireFrontDesk(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseFrontDesk(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

function roomPayload(
  room: {
    room: string;
    roomLabel: string;
    roomType?: string;
    roomToken: string;
    stayId: string;
    checkInAt: string;
    checkOutAt: string;
    housekeeping?: string;
    guestNameMasked?: string;
    guestEmailMasked?: string;
    stayGuests?: StayGuest[];
    guestCounts?: { total: number; adults: number; children: number };
  },
  extra: Record<string, unknown> = {},
) {
  return {
    room: room.room,
    roomLabel: room.roomLabel,
    roomType: room.roomType || "Standard",
    roomToken: room.roomToken,
    stayId: room.stayId,
    checkInAt: room.checkInAt,
    checkOutAt: room.checkOutAt,
    housekeeping: room.housekeeping || "ready",
    stayPhase: getStayPhase(room),
    guestNameMasked: room.guestNameMasked,
    guestEmailMasked: room.guestEmailMasked,
    stayGuests: room.stayGuests || [],
    guestCounts: room.guestCounts || {
      total: (room.stayGuests || []).length,
      adults: (room.stayGuests || []).filter((g) => g.kind === "adult").length,
      children: (room.stayGuests || []).filter((g) => g.kind === "child").length,
    },
    ...extra,
  };
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const auth = await requireFrontDesk(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Front desk access required." : "Sign in required.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }

  let body: {
    slug?: string;
    token?: string;
    action?: string;
    nights?: number;
    guestName?: string;
    guestPhone?: string;
    guestEmail?: string;
    guestAge?: number;
    guestKind?: string;
    party?: { name?: string; age?: number; kind?: string }[];
    stayGuestId?: string;
    stayGuestName?: string;
    stayGuestAge?: number;
    stayGuestKind?: string;
    housekeeping?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  const action = body.action?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong hotel." }, { status: 403 });
  }
  if (!token || !ACTIONS.has(action)) {
    return NextResponse.json({ ok: false, error: "Invalid front desk action." }, { status: 400 });
  }
  if (!getDemoHotel(slug, token)) {
    return NextResponse.json({ ok: false, error: "Room not found." }, { status: 404 });
  }

  if (action === "set_housekeeping") {
    const result = setRoomHousekeeping(slug, token, body.housekeeping);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "stay.set_housekeeping",
      summary: `${result.room.roomLabel}: housekeeping → ${result.room.housekeeping}`,
      meta: { token, housekeeping: String(result.room.housekeeping) },
    });
    return NextResponse.json(
      { ok: true, action, room: roomPayload(result.room) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "revoke_unlocks") {
    const revoked = revokeUnlocksForRoom(slug, token);
    const room = getDemoHotel(slug, token)!;
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "stay.revoke_unlocks",
      summary: `${room.roomLabel}: revoked ${revoked} guest unlock(s)`,
      meta: { token, unlocksRevoked: revoked },
    });
    return NextResponse.json(
      {
        ok: true,
        action,
        unlocksRevoked: revoked,
        room: roomPayload({
          room: room.room,
          roomLabel: room.roomLabel,
          roomType: room.roomType,
          roomToken: room.roomToken,
          stayId: room.stayId,
          checkInAt: room.checkInAt,
          checkOutAt: room.checkOutAt,
          housekeeping: room.housekeeping,
          guestNameMasked: maskGuestName(room.guestName),
          guestEmailMasked: maskEmail(room.guestEmail),
          stayGuests: room.stayGuests,
        }),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "check_out") {
    const current = getDemoHotel(slug, token)!;
    if (getStayPhase(current) !== "active") {
      return NextResponse.json(
        { ok: false, error: "Room is not on an active stay." },
        { status: 400 },
      );
    }
    const revoked = revokeUnlocksForRoom(slug, token);
    const room = checkOutRoom(slug, token);
    if (!room) {
      return NextResponse.json({ ok: false, error: "Could not check out." }, { status: 404 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "stay.check_out",
      summary: `${room.roomLabel}: checked out`,
      meta: { token, unlocksRevoked: revoked },
    });
    return NextResponse.json(
      { ok: true, action, unlocksRevoked: revoked, room: roomPayload(room) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "update_guest") {
    const current = getDemoHotel(slug, token)!;
    if (getStayPhase(current) !== "active") {
      return NextResponse.json(
        { ok: false, error: "Only active stays can update guest contact." },
        { status: 400 },
      );
    }
    const room = updateRoomGuest(slug, token, {
      name: body.guestName || "",
      phone: body.guestPhone || "",
      email: body.guestEmail || "",
    });
    if (!room) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid guest name, 10-digit mobile, and email." },
        { status: 400 },
      );
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "stay.update_guest",
      summary: `${room.roomLabel}: updated guest contact`,
      meta: { token },
    });
    return NextResponse.json(
      { ok: true, action, room: roomPayload(room) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "add_stay_guest" || action === "update_stay_guest" || action === "delete_stay_guest") {
    const current = getDemoHotel(slug, token)!;
    if (getStayPhase(current) !== "active") {
      return NextResponse.json(
        { ok: false, error: "Only active stays can manage guest ages." },
        { status: 400 },
      );
    }
    if (action === "add_stay_guest") {
      const result = addStayGuest(slug, token, {
        name: body.stayGuestName || body.guestName,
        age: body.stayGuestAge ?? body.guestAge,
        kind: body.stayGuestKind || body.guestKind,
      });
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
      }
      recordHotelAudit({
        slug,
        actorEmail: auth.session.email,
        actorRole: auth.session.role,
        action: "stay.add_guest",
        summary: `${result.room.roomLabel}: added stay guest`,
        meta: { token, guestId: result.guest.id },
      });
      return NextResponse.json(
        { ok: true, action, guest: result.guest, room: roomPayload(result.room) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (action === "update_stay_guest") {
      const result = updateStayGuest(slug, token, body.stayGuestId || "", {
        name: body.stayGuestName,
        age: body.stayGuestAge,
        kind: body.stayGuestKind,
      });
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
      }
      recordHotelAudit({
        slug,
        actorEmail: auth.session.email,
        actorRole: auth.session.role,
        action: "stay.update_party_guest",
        summary: `${result.room.roomLabel}: updated stay guest`,
        meta: { token, guestId: result.guest.id },
      });
      return NextResponse.json(
        { ok: true, action, guest: result.guest, room: roomPayload(result.room) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const result = deleteStayGuest(slug, token, body.stayGuestId || "");
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "stay.delete_guest",
      summary: `${result.room.roomLabel}: removed stay guest`,
      meta: { token, guestId: body.stayGuestId || "" },
    });
    return NextResponse.json(
      { ok: true, action, deleted: true, room: roomPayload(result.room) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "check_in") {
    const current = getDemoHotel(slug, token)!;
    if (getStayPhase(current) === "active") {
      return NextResponse.json(
        { ok: false, error: "Room already has an active stay. Check out first." },
        { status: 400 },
      );
    }
    if (!canCheckInWithHousekeeping(current.housekeeping)) {
      return NextResponse.json(
        {
          ok: false,
          error: `Room is ${formatHousekeepingStatus(current.housekeeping)}. Mark Ready before check-in.`,
        },
        { status: 400 },
      );
    }
    const room = checkInRoom(slug, token, {
      name: body.guestName || "",
      phone: body.guestPhone || "",
      email: body.guestEmail || "",
      nights: body.nights ?? 1,
      age: body.guestAge,
      kind: body.guestKind,
      party: body.party,
    });
    if (!room) {
      return NextResponse.json(
        {
          ok: false,
          error: "Enter valid contact, age, Adult/Child, and nights. Extra guests need name + age + kind.",
        },
        { status: 400 },
      );
    }
    const revoked = revokeUnlocksForRoom(slug, token);
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "stay.check_in",
      summary: `${room.roomLabel}: checked in (${room.nights} night${room.nights === 1 ? "" : "s"})`,
      meta: { token, nights: room.nights, unlocksRevoked: revoked },
    });
    return NextResponse.json(
      {
        ok: true,
        action,
        unlocksRevoked: revoked,
        room: roomPayload(room, { nights: room.nights }),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const current = getDemoHotel(slug, token)!;
  if (getStayPhase(current) !== "active") {
    return NextResponse.json(
      { ok: false, error: "Only active stays can be extended." },
      { status: 400 },
    );
  }
  const extended = extendRoomStay(slug, token, body.nights ?? 1);
  if (!extended) {
    return NextResponse.json({ ok: false, error: "Could not extend stay." }, { status: 404 });
  }
  recordHotelAudit({
    slug,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "stay.extend",
    summary: `${extended.roomLabel}: extended +${extended.nightsAdded} night(s)`,
    meta: { token, nightsAdded: extended.nightsAdded },
  });
  return NextResponse.json(
    {
      ok: true,
      action,
      room: roomPayload(extended, { nightsAdded: extended.nightsAdded }),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
