import { hotels, persistCustomHotel } from "@/lib/hotel-store";
import { ownerRoomPayload } from "@/lib/hotel-owner-room-payload";
import { hotelRoomHasOpenBooking, syncHotelBookingsForRoom } from "@/lib/hotel-room-bookings";
import {
  parseHotelBedType,
  parseHotelRoomStatus,
  parseRoomFloor,
  parseRoomMaxGuests,
} from "@/lib/hotel-room-fields";
import { deleteHotelRoomPhoto } from "@/lib/hotel-room-photo";
import { stayLabel } from "@/lib/hotel-room-view";
import { getStayPhase } from "@/lib/hotel-stay";
import { parseHotelRoomType } from "@/lib/hotel-types";
import { hotelWifiName, nextHotelWifiPassword } from "@/lib/hotel-wifi";
import type { RoomSeed } from "@/lib/hotel-store";

function randomRoomToken() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "hr";
  for (let i = 0; i < 14; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/**
 * Point 5 — owner regenerate after QR leak suspicion.
 * Old token stops working; new sticker/link needed (forever-QR reprint).
 * Also rotates Wi‑Fi password for that room.
 */
export function regenerateRoomToken(slug: string, token: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;

  const oldToken = room.roomToken;
  let next = randomRoomToken();
  while (found.rooms.some((entry) => entry.roomToken === next)) {
    next = randomRoomToken();
  }
  room.roomToken = next;
  room.wifiPassword = nextHotelWifiPassword(slug, room.room);
  room.stayId = `stay-${room.room}-${Date.now().toString(36)}`;
  persistCustomHotel(slug);

  return {
    slug,
    room: room.room,
    roomLabel: room.roomLabel,
    oldToken,
    newToken: next,
    wifiName: room.wifiName,
    // owner-only: new wifi after regenerate
    wifiPassword: room.wifiPassword,
    stayId: room.stayId,
  };
}

function normalizeRoomNumber(raw: string) {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

function vacantStayWindow(room: string) {
  const end = new Date();
  end.setHours(end.getHours() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 1);
  return {
    stayId: `stay-${room}-vacant-${Date.now().toString(36)}`,
    checkIn: stayLabel(start),
    checkOut: stayLabel(end),
    checkInAt: start.toISOString(),
    checkOutAt: end.toISOString(),
  };
}

export function addHotelRoom(
  slug: string,
  input: {
    room?: string;
    roomLabel?: string;
    roomType?: string;
    floor?: string;
    maxGuests?: string | number;
    bedType?: string;
    nightlyRate?: string | number;
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  if (found.rooms.length >= 80) {
    return { ok: false as const, error: "Room limit reached (80)." };
  }

  const roomNo = normalizeRoomNumber(input.room || "");
  if (!/^[A-Z0-9]{1,8}$/.test(roomNo)) {
    return { ok: false as const, error: "Enter a valid room number (letters/numbers, max 8)." };
  }
  if (found.rooms.some((entry) => entry.room.toUpperCase() === roomNo)) {
    return { ok: false as const, error: "That room number already exists." };
  }

  const roomType = parseHotelRoomType(input.roomType || "Standard");
  if (!roomType) return { ok: false as const, error: "Choose a valid room type." };

  let roomLabel = (input.roomLabel || "").trim();
  if (!roomLabel) roomLabel = `Room ${roomNo}`;
  if (roomLabel.length < 2 || roomLabel.length > 40) {
    return { ok: false as const, error: "Room label must be 2–40 characters." };
  }

  const floor = parseRoomFloor(input.floor);
  if (floor === null) return { ok: false as const, error: "Floor can be up to 20 characters." };
  const maxGuests = parseRoomMaxGuests(input.maxGuests);
  if (maxGuests === null) return { ok: false as const, error: "Max guests must be 1–8." };
  const bedType = parseHotelBedType(input.bedType);
  if (bedType === null) return { ok: false as const, error: "Choose a valid bed type." };
  let nightlyRate: number | undefined;
  if (input.nightlyRate !== undefined && String(input.nightlyRate).trim() !== "") {
    const rate = Math.round(Number(input.nightlyRate));
    if (!Number.isFinite(rate) || rate < 500 || rate > 200000) {
      return { ok: false as const, error: "Nightly rate must be ₹500–₹200000." };
    }
    nightlyRate = rate;
  }

  let token = randomRoomToken();
  while (found.rooms.some((entry) => entry.roomToken === token)) {
    token = randomRoomToken();
  }

  const room: RoomSeed = {
    roomToken: token,
    ...vacantStayWindow(roomNo),
    wifiName: hotelWifiName(found.name, slug),
    wifiPassword: nextHotelWifiPassword(slug, roomNo),
    guestName: "Vacant",
    guestPhone: "9000000000",
    guestEmail: `vacant.${roomNo.toLowerCase()}@${slug}.demo`,
    stayGuests: [],
    room: roomNo,
    roomLabel,
    roomType,
    floor,
    maxGuests,
    bedType,
    roomStatus: "available",
    nightlyRate,
    housekeeping: "ready",
  };
  found.rooms = [...found.rooms, room];
  persistCustomHotel(slug);
  return {
    ok: true as const,
    room: ownerRoomPayload(slug, room),
  };
}

export function updateHotelRoom(
  slug: string,
  token: string,
  patch: {
    room?: string;
    roomLabel?: string;
    roomType?: string;
    floor?: string;
    maxGuests?: string | number;
    bedType?: string;
    roomStatus?: string;
    nightlyRate?: string | number | null;
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const index = found.rooms.findIndex((entry) => entry.roomToken === token.trim());
  if (index < 0) return { ok: false as const, error: "Room not found." };
  const current = found.rooms[index];
  const next: RoomSeed = { ...current };

  if (typeof patch.room === "string") {
    const roomNo = normalizeRoomNumber(patch.room);
    if (!/^[A-Z0-9]{1,8}$/.test(roomNo)) {
      return { ok: false as const, error: "Enter a valid room number (letters/numbers, max 8)." };
    }
    if (found.rooms.some((entry, i) => i !== index && entry.room.toUpperCase() === roomNo)) {
      return { ok: false as const, error: "That room number already exists." };
    }
    next.room = roomNo;
  }
  if (typeof patch.roomLabel === "string") {
    const roomLabel = patch.roomLabel.trim();
    if (roomLabel.length < 2 || roomLabel.length > 40) {
      return { ok: false as const, error: "Room label must be 2–40 characters." };
    }
    next.roomLabel = roomLabel;
  }
  if (typeof patch.roomType === "string") {
    const roomType = parseHotelRoomType(patch.roomType);
    if (!roomType) return { ok: false as const, error: "Choose a valid room type." };
    if (roomType !== (current.roomType || "Standard") && getStayPhase(current) === "active") {
      return { ok: false as const, error: "Check out the guest before changing this room type." };
    }
    next.roomType = roomType;
  }
  if (typeof patch.floor === "string") {
    const floor = parseRoomFloor(patch.floor);
    if (floor === null) return { ok: false as const, error: "Floor can be up to 20 characters." };
    next.floor = floor;
  }
  if (patch.maxGuests !== undefined) {
    const maxGuests = parseRoomMaxGuests(patch.maxGuests);
    if (maxGuests === null) return { ok: false as const, error: "Max guests must be 1–8." };
    next.maxGuests = maxGuests;
  }
  if (typeof patch.bedType === "string") {
    const bedType = parseHotelBedType(patch.bedType);
    if (bedType === null) return { ok: false as const, error: "Choose a valid bed type." };
    next.bedType = bedType;
  }
  if (typeof patch.roomStatus === "string") {
    const roomStatus = parseHotelRoomStatus(patch.roomStatus);
    if (!roomStatus) return { ok: false as const, error: "Choose Available or Out of order." };
    if (roomStatus === "out_of_order") {
      if (getStayPhase(current) === "active") {
        return { ok: false as const, error: "Check out the guest before marking this room out of order." };
      }
      if (hotelRoomHasOpenBooking(slug, current.roomToken)) {
        return { ok: false as const, error: "Cancel or finish the booking before marking this room out of order." };
      }
    }
    next.roomStatus = roomStatus;
  }
  if (patch.nightlyRate !== undefined) {
    const raw = patch.nightlyRate === null ? "" : String(patch.nightlyRate).trim();
    const currentRate = typeof current.nightlyRate === "number" && current.nightlyRate > 0 ? Math.round(current.nightlyRate) : 0;
    const nextRate = raw === "" ? 0 : Math.round(Number(raw));
    if (raw !== "" && (!Number.isFinite(nextRate) || nextRate < 500 || nextRate > 200000)) {
      return { ok: false as const, error: "Nightly rate must be ₹500–₹200000." };
    }
    if (nextRate !== currentRate && getStayPhase(current) === "active") {
      return { ok: false as const, error: "Check out the guest before changing this room rate." };
    }
    next.nightlyRate = nextRate > 0 ? nextRate : undefined;
  }

  found.rooms = found.rooms.map((entry, i) => (i === index ? next : entry));
  persistCustomHotel(slug);
  if (next.room !== current.room || next.roomLabel !== current.roomLabel) {
    syncHotelBookingsForRoom(slug, next.roomToken, next.room, next.roomLabel);
  }
  return {
    ok: true as const,
    room: ownerRoomPayload(slug, next),
  };
}

export function deleteHotelRoom(slug: string, token: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  if (found.rooms.length <= 1) {
    return { ok: false as const, error: "Keep at least one room." };
  }
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };

  if (getStayPhase(room) === "active") {
    return { ok: false as const, error: "Check out the guest before deleting this room." };
  }
  if (hotelRoomHasOpenBooking(slug, room.roomToken)) {
    return { ok: false as const, error: "Cancel or finish the booking before deleting this room." };
  }

  found.rooms = found.rooms.filter((entry) => entry.roomToken !== room.roomToken);
  persistCustomHotel(slug);
  deleteHotelRoomPhoto(slug, room.roomToken);
  return {
    ok: true as const,
    roomToken: room.roomToken,
    roomLabel: room.roomLabel,
    deleted: true as const,
  };
}
