import {
  canCheckInWithHousekeeping,
  housekeepingAfterCheckout,
  parseHousekeepingStatus,
} from "@/lib/hotel-housekeeping";
import { hotels, persistCustomHotel } from "@/lib/hotel-store";
import {
  normalizeStayGuest,
  roomSnapshot,
  stayLabel,
} from "@/lib/hotel-room-view";
import { normalizeGuestPhone } from "@/lib/hotel-contact";
import { applyHotelClock, DEFAULT_CHECK_OUT_TIME, hotelClockOrDefault } from "@/lib/hotel-stay-times";
import type { StayGuest, StayGuestInput } from "@/lib/hotel-types";
import { nextHotelWifiPassword } from "@/lib/hotel-wifi";
import { roomIsOutOfOrder, roomMaxGuests } from "@/lib/hotel-room-fields";

/** Update guest contact on an active stay (desk / owner). */
export function updateRoomGuest(
  slug: string,
  token: string,
  guest: { name: string; phone: string; email: string },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;
  const name = guest.name.trim();
  const phone = normalizeGuestPhone(guest.phone);
  const email = guest.email.trim().toLowerCase();
  if (name.length < 2) return null;
  if (!/^[6-9]\d{9}$/.test(phone)) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  room.guestName = name;
  room.guestPhone = phone;
  room.guestEmail = email;
  if (Array.isArray(room.stayGuests) && room.stayGuests.length > 0) {
    room.stayGuests = room.stayGuests.map((entry, index) =>
      index === 0 ? { ...entry, name } : entry,
    );
  }
  persistCustomHotel(slug);
  return roomSnapshot(room);
}

/** Desk action: push checkout out by N nights (keeps guest active). */
export function extendRoomStay(slug: string, token: string, nights = 1) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;
  const add = Math.max(1, Math.min(14, Math.floor(nights || 1)));
  const end = new Date(room.checkOutAt);
  if (!Number.isFinite(end.getTime())) return null;
  end.setDate(end.getDate() + add);
  room.checkOutAt = end.toISOString();
  room.checkOut = stayLabel(end);
  persistCustomHotel(slug);
  return { ...roomSnapshot(room), nightsAdded: add };
}

/**
 * Front desk check-out — end stay now, revoke guest access, keep forever QR.
 * Wi‑Fi password rotates so the next guest gets a fresh key.
 */
export function checkOutRoom(slug: string, token: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;

  const end = new Date();
  room.checkOutAt = end.toISOString();
  room.checkOut = stayLabel(end);
  room.stayId = `stay-${room.room}-out-${Date.now().toString(36)}`;
  room.wifiPassword = nextHotelWifiPassword(slug, room.room);
  room.guestName = "Vacant";
  room.guestPhone = "";
  room.guestEmail = `vacant.${room.room}@${slug}.demo`;
  room.stayGuests = [];
  room.housekeeping = housekeepingAfterCheckout();
  room.lastCheckoutAt = end.toISOString();
  persistCustomHotel(slug);

  return roomSnapshot(room);
}

/** Front desk / owner: Dirty → Cleaning → Ready. */
export function setRoomHousekeeping(slug: string, token: string, statusRaw: unknown) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) {
    return { ok: false as const, error: "Hotel not found." };
  }
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  const status = parseHousekeepingStatus(statusRaw);
  if (!status) {
    return { ok: false as const, error: "Housekeeping must be Dirty, Cleaning, or Ready." };
  }
  room.housekeeping = status;
  persistCustomHotel(slug);
  return { ok: true as const, room: roomSnapshot(room) };
}

/**
 * Front desk check-in — new guest on forever door QR (token unchanged).
 * Opens an active stay window for `nights` nights from now.
 */
export function checkInRoom(
  slug: string,
  token: string,
  guest: {
    name: string;
    phone: string;
    email: string;
    nights?: number;
    age?: number;
    kind?: string;
    party?: StayGuestInput[];
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;
  if (!canCheckInWithHousekeeping(room.housekeeping)) {
    return null;
  }
  if (roomIsOutOfOrder(room)) {
    return null;
  }

  const name = guest.name.trim();
  const phone = normalizeGuestPhone(guest.phone);
  const email = guest.email.trim().toLowerCase();
  const nights = Math.max(1, Math.min(14, Math.floor(guest.nights || 1)));
  if (name.length < 2) return null;
  if (!/^[6-9]\d{9}$/.test(phone)) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;

  const primary = normalizeStayGuest({
    name,
    age: guest.age ?? 30,
    kind: guest.kind || "adult",
  });
  if (!primary) return null;

  const party: StayGuest[] = [primary];
  for (const entry of guest.party || []) {
    const next = normalizeStayGuest(entry);
    if (!next) return null;
    if (party.length >= 12) return null;
    party.push(next);
  }
  if (party.length > roomMaxGuests(room)) return null;

  const now = new Date();
  const checkOutTime = hotelClockOrDefault(found.checkOutTime, DEFAULT_CHECK_OUT_TIME);
  // Staff explicitly checked the guest in now, so QR verification opens immediately
  // (avoids UTC/policy-clock mismatch locking the room as "Check-in not open").
  const start = now;
  const end = applyHotelClock(new Date(start.getTime()), checkOutTime);
  end.setDate(end.getDate() + nights);
  if (end.getTime() <= start.getTime()) {
    end.setTime(start.getTime() + nights * 24 * 60 * 60 * 1000);
  }

  room.guestName = name;
  room.guestPhone = phone;
  room.guestEmail = email;
  room.stayGuests = party;
  room.checkInAt = start.toISOString();
  room.checkOutAt = end.toISOString();
  room.checkIn = stayLabel(start);
  room.checkOut = stayLabel(end);
  room.stayId = `stay-${room.room}-${Date.now().toString(36)}`;
  room.wifiPassword = nextHotelWifiPassword(slug, room.room);
  room.folioAdvance = 0;
  room.folioDiscount = 0;
  room.folioDiscountReason = "";
  room.folioExtras = [];
  room.folioSettledAt = null;
  room.folioSettledMethod = null;
  room.folioSplitPayments = [];
  room.folioBillId = null;
  // keep lastFolioBill from previous stay for reprint
  room.lastCheckInAt = start.toISOString();
  persistCustomHotel(slug);

  return { ...roomSnapshot(room), nights };
}

export function addStayGuest(slug: string, token: string, input: StayGuestInput) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (!Array.isArray(room.stayGuests)) room.stayGuests = [];
  if (room.stayGuests.length >= 12) {
    return { ok: false as const, error: "Guest limit reached (12)." };
  }
  if (room.stayGuests.length >= roomMaxGuests(room)) {
    return { ok: false as const, error: `This room allows up to ${roomMaxGuests(room)} guests.` };
  }
  const guest = normalizeStayGuest(input);
  if (!guest) {
    return {
      ok: false as const,
      error: "Enter name, age, and Adult/Child (child age 0–17).",
    };
  }
  room.stayGuests = [...room.stayGuests, guest];
  persistCustomHotel(slug);
  return { ok: true as const, guest, room: roomSnapshot(room) };
}

export function updateStayGuest(
  slug: string,
  token: string,
  guestId: string,
  input: StayGuestInput,
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  const index = (room.stayGuests || []).findIndex((entry) => entry.id === guestId.trim());
  if (index < 0) return { ok: false as const, error: "Guest not found." };
  const next = normalizeStayGuest(input);
  if (!next) {
    return {
      ok: false as const,
      error: "Enter name, age, and Adult/Child (child age 0–17).",
    };
  }
  next.id = room.stayGuests[index].id;
  room.stayGuests = room.stayGuests.map((entry, i) => (i === index ? next : entry));
  persistCustomHotel(slug);
  return { ok: true as const, guest: next, room: roomSnapshot(room) };
}

export function deleteStayGuest(slug: string, token: string, guestId: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  const before = (room.stayGuests || []).length;
  if (before <= 1) {
    return { ok: false as const, error: "Keep at least one guest on the stay." };
  }
  room.stayGuests = (room.stayGuests || []).filter((entry) => entry.id !== guestId.trim());
  if (room.stayGuests.length === before) {
    return { ok: false as const, error: "Guest not found." };
  }
  persistCustomHotel(slug);
  return { ok: true as const, deleted: true as const, room: roomSnapshot(room) };
}
