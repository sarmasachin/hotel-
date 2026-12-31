import { NextResponse } from "next/server";
import { maskEmail, maskGuestName } from "@/lib/demo-hotel";
import {
  addStayGuest,
  checkInRoom,
  checkOutRoom,
  deleteStayGuest,
  extendRoomStay,
  setRoomHousekeeping,
  updateRoomGuest,
  updateStayGuest,
} from "@/lib/hotel-stays";
import { isRoomFolioSettled } from "@/lib/hotel-folio-ops";
import { getDemoHotel } from "@/lib/hotel-store";
import { requireFrontDesk, roomPayload } from "@/lib/front-desk-actions";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import { canCheckInWithHousekeeping, formatHousekeepingStatus } from "@/lib/hotel-housekeeping";
import { roomIsOutOfOrder, roomMaxGuests } from "@/lib/hotel-room-fields";
import { getStayPhase } from "@/lib/hotel-stay";
import { revokeUnlocksForRoom } from "@/lib/hotel-unlock";
import { assertStaffCsrf } from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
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

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const auth = await requireFrontDesk(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Front desk access required." : "Your session has expired. Please sign in again.",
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
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  const action = body.action?.trim() || "";
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!token || !ACTIONS.has(action)) {
    return NextResponse.json({ ok: false, error: "Couldn't complete this front desk action. Please refresh and try again." }, { status: 400 });
  }
  if (!getDemoHotel(slug, token)) {
    return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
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
    if (!isRoomFolioSettled(slug, token)) {
      return NextResponse.json(
        { ok: false, error: "Settle the stay bill before checkout." },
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
    if (roomIsOutOfOrder(current)) {
      return NextResponse.json(
        { ok: false, error: "This room is out of order. Mark it available before check-in." },
        { status: 400 },
      );
    }
    const partySize = 1 + (Array.isArray(body.party) ? body.party.length : 0);
    if (partySize > roomMaxGuests(current)) {
      return NextResponse.json(
        { ok: false, error: `This room allows up to ${roomMaxGuests(current)} guests.` },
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
