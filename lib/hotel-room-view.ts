import { parseHousekeepingStatus } from "@/lib/hotel-housekeeping";
import type { RoomSeed } from "@/lib/hotel-store";
import {
  parseStayGuestKind,
  type StayGuest,
  type StayGuestInput,
} from "@/lib/hotel-types";

export function formatHotelRupee(amount: number) {
  return `₹${amount}`;
}

export function maskGuestName(name: string) {
  return name.replace(/[A-Za-z]/g, "*");
}

export function maskEmail(email: string) {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "***";
  const head = user.slice(0, 1);
  return `${head}***@${domain}`;
}

export function maskSecret(value: string) {
  return "*".repeat(Math.max(8, value.length));
}

export function countStayGuests(guests: StayGuest[]) {
  return {
    total: guests.length,
    adults: guests.filter((guest) => guest.kind === "adult").length,
    children: guests.filter((guest) => guest.kind === "child").length,
  };
}

export function stayLabel(when: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  })
    .format(when)
    .replace(",", " ·");
}

export function roomSnapshot(room: RoomSeed) {
  const stayGuests = (room.stayGuests || []).map((guest) => ({ ...guest }));
  return {
    room: room.room,
    roomLabel: room.roomLabel,
    roomType: room.roomType || "Standard",
    roomToken: room.roomToken,
    stayId: room.stayId,
    checkInAt: room.checkInAt,
    checkOutAt: room.checkOutAt,
    housekeeping: parseHousekeepingStatus(room.housekeeping) || "ready",
    guestNameMasked: maskGuestName(room.guestName),
    guestEmailMasked: maskEmail(room.guestEmail),
    stayGuests,
    guestCounts: countStayGuests(stayGuests),
  };
}

export function normalizeStayGuest(input: StayGuestInput): StayGuest | null {
  const name = (input.name || "").trim();
  const age = Number(input.age);
  const kind = parseStayGuestKind(input.kind);
  if (name.length < 2 || name.length > 80) return null;
  if (!Number.isInteger(age) || age < 0 || age > 120) return null;
  if (!kind) return null;
  if (kind === "child" && age > 17) return null;
  if (kind === "adult" && age < 18) return null;
  return {
    id: `sg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    age,
    kind,
  };
}
