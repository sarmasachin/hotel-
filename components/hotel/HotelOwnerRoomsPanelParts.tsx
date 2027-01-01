"use client";

import type { HotelRoomType } from "@/lib/demo-hotel";
import { formatSheetDate, istDateKey } from "@/lib/hotel-booking-dates";
import type { HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { formatHotelRoomStatus } from "@/lib/hotel-room-fields";

export type OwnerRoom = {
  room: string;
  roomLabel: string;
  roomType: HotelRoomType;
  roomToken: string;
  checkInAt: string;
  checkOutAt: string;
  housekeeping?: HousekeepingStatus;
  guestNameMasked: string;
  wifiName: string;
  floor?: string;
  maxGuests?: number;
  bedType?: string;
  roomStatus?: string;
  nightlyRate?: number;
  effectiveRate?: number;
  photoUrl?: string;
  qrPath: string;
};

export type RoomFormPayload = {
  room: string;
  roomLabel: string;
  roomType: HotelRoomType;
  floor: string;
  maxGuests: string;
  bedType: string;
  roomStatus: string;
  nightlyRate: string;
};

export function FilterChip({
  label,
  selected,
  count,
  onClick,
}: {
  label: string;
  selected: boolean;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`h-9 shrink-0 rounded-full px-4 text-xs font-semibold ${
        selected ? "bg-[#7c5cfc] text-white" : "bg-[#f4f6fb] text-[#5d6578]"
      }`}
    >
      {label}
      <span className={`ml-1 ${selected ? "text-white/70" : "text-[#8b93a7]"}`}>{count}</span>
    </button>
  );
}

export function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}

export async function postRoomJson(url: string, method: "POST" | "PATCH" | "DELETE", body: unknown) {
  return fetch(url, {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
    body: JSON.stringify(body),
  });
}

export function roomMetaLine(room: OwnerRoom) {
  const bits = [`#${room.room}`, room.roomType];
  if (room.floor) bits.push(`Floor ${room.floor}`);
  if (room.bedType) bits.push(room.bedType);
  if (room.maxGuests) bits.push(`Max ${room.maxGuests}`);
  return bits.join(" · ");
}

export function roomMatchesQuery(room: OwnerRoom, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [
    room.room,
    room.roomLabel,
    room.roomType,
    room.wifiName,
    room.floor,
    room.floor ? `Floor ${room.floor}` : "",
    room.bedType,
    room.roomStatus,
    formatHotelRoomStatus(room.roomStatus),
    room.roomStatus === "out_of_order" ? "OOO" : "",
  ]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes(q));
}

export function upcomingStayMap(bookings: { roomToken: string; checkIn: string; checkOut: string }[]) {
  const today = istDateKey();
  const next: Record<string, string> = {};
  const sorted = [...bookings].sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  for (const booking of sorted) {
    if (booking.checkOut <= today || next[booking.roomToken]) continue;
    next[booking.roomToken] = `Next stay ${formatSheetDate(booking.checkIn)} – ${formatSheetDate(booking.checkOut)}`;
  }
  return next;
}
