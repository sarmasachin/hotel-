import { nightsBetween } from "@/lib/hotel-booking-dates";
import { formatHotelBookingSource, formatHotelMealPlan } from "@/lib/hotel-booking-options";
import { bookingWhatsAppUrl } from "@/lib/hotel-whatsapp";
import {
  cellKind,
  type SheetBooking,
  type SheetCellKind,
  type SheetRoom,
} from "@/components/hotel/HotelOwnerSheetGrid";

export type SheetViewTab = "day" | "upcoming" | "pending" | "cancelled";
export type SheetStatusFilter = "all" | SheetCellKind;
export type SheetSourceFilter = "all" | "direct" | "travel_agent";
export type SheetSort = "checkin_asc" | "checkin_desc" | "value_desc" | "room";

export type SheetKpis = {
  totalRooms: number;
  freeToday: number;
  occupiedToday: number;
  bookedToday: number;
  arrivalsToday: number;
  checkoutsToday: number;
  unconfirmedCount: number;
  occupancyPercent: number;
  pipelineRevenue: number;
  totalAdvance: number;
};

export function formatSheetInr(amount: number) {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString("en-IN")}`;
}

export function bookingNights(booking: Pick<SheetBooking, "checkIn" | "checkOut">) {
  return Math.max(1, nightsBetween(booking.checkIn, booking.checkOut));
}

export function bookingEstimate(booking: SheetBooking) {
  const rate = Number(booking.manualRate) || 0;
  return rate > 0 ? rate * bookingNights(booking) : 0;
}

export function bookingPaidPercent(booking: SheetBooking) {
  const est = bookingEstimate(booking);
  const adv = Number(booking.advance) || 0;
  if (est <= 0) return adv > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((adv / est) * 100)));
}

export function bookingInitials(name: string) {
  const parts = (name || "G").replace(/[^A-Za-z0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || "GU").slice(0, 2).toUpperCase();
}

export function hkMeta(hk?: string) {
  const val = (hk || "ready").toLowerCase();
  if (val === "dirty") return { label: "Dirty", dotCls: "is-dirty", pillTone: "bad" as const };
  if (val === "cleaning") return { label: "Cleaning", dotCls: "is-cleaning", pillTone: "warn" as const };
  return { label: "Ready", dotCls: "", pillTone: "ok" as const };
}

export function voucherPdfHref(slug: string, bookingId: string) {
  return `/api/hotel-owner/bookings?slug=${encodeURIComponent(slug)}&format=voucher&id=${encodeURIComponent(bookingId)}`;
}

export function bookingWaUrl(hotelName: string | undefined, b: SheetBooking) {
  return bookingWhatsAppUrl({
    hotelName,
    roomLabel: b.roomLabel,
    guestName: b.guestName,
    guestPhone: b.guestPhone,
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    persons: b.persons,
    mealPlan: b.mealPlan,
    bookingSource: b.bookingSource,
    agentName: b.agentName,
    manualRate: b.manualRate,
    advance: b.advance,
  });
}

export function computeSheetKpis(rooms: SheetRoom[], bookings: SheetBooking[], today: string): SheetKpis {
  let freeToday = 0;
  let occupiedToday = 0;
  let bookedToday = 0;
  for (const room of rooms) {
    const k = cellKind(room, bookings, today).kind;
    if (k === "available" || k === "checkout") freeToday += 1;
    else if (k === "occupied") occupiedToday += 1;
    else if (k === "booked") bookedToday += 1;
  }
  const upcoming = bookings.filter((b) => b.checkOut > today);
  const arrivalsToday = bookings.filter((b) => b.checkIn === today).length;
  const checkoutsToday =
    bookings.filter((b) => b.checkOut === today).length +
    rooms.filter((r) => r.stayCheckOut === today).length;
  const unconfirmedCount = upcoming.filter((b) => !b.confirmedAt).length;
  const pipelineRevenue = upcoming.reduce((sum, b) => sum + bookingEstimate(b), 0);
  const totalAdvance = upcoming.reduce((sum, b) => sum + (Number(b.advance) || 0), 0);
  const totalRooms = rooms.length;
  const used = occupiedToday + bookedToday;
  const occupancyPercent = totalRooms > 0 ? Math.round((used / totalRooms) * 100) : 0;

  return {
    totalRooms,
    freeToday,
    occupiedToday,
    bookedToday,
    arrivalsToday,
    checkoutsToday,
    unconfirmedCount,
    occupancyPercent,
    pipelineRevenue,
    totalAdvance,
  };
}

export function extractRoomTypes(rooms: SheetRoom[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const room of rooms) {
    const t = (room.roomType || "").trim();
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

export function filterCalendarRooms(
  rooms: SheetRoom[],
  bookings: SheetBooking[],
  selectedDay: string,
  opts: { roomType: string; status: SheetStatusFilter; source: SheetSourceFilter },
) {
  return rooms.filter((room) => {
    if (opts.roomType !== "all" && (room.roomType || "") !== opts.roomType) return false;
    const cell = cellKind(room, bookings, selectedDay);
    if (opts.status !== "all" && cell.kind !== opts.status) return false;
    if (opts.source !== "all") {
      if (!cell.booking) return false;
      const src = cell.booking.bookingSource === "travel_agent" ? "travel_agent" : "direct";
      if (src !== opts.source) return false;
    }
    return true;
  });
}

export function matchesBookingQuery(booking: SheetBooking, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [
    booking.guestName,
    booking.guestPhone,
    booking.guestEmail || "",
    booking.roomLabel,
    booking.idNote || "",
    booking.agentName || "",
    booking.bookingSource === "travel_agent" ? "travel agent" : "direct",
  ]
    .join(" ")
    .toLowerCase()
    .includes(q);
}

export function filterAndSortBookings(
  list: SheetBooking[],
  rooms: SheetRoom[],
  opts: { query: string; roomType: string; source: SheetSourceFilter; sort: SheetSort },
) {
  const roomTypeByToken = new Map(rooms.map((r) => [r.roomToken, r.roomType || ""]));
  const filtered = list.filter((b) => {
    if (!matchesBookingQuery(b, opts.query)) return false;
    if (opts.roomType !== "all" && roomTypeByToken.get(b.roomToken) !== opts.roomType) return false;
    if (opts.source !== "all") {
      const src = b.bookingSource === "travel_agent" ? "travel_agent" : "direct";
      if (src !== opts.source) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (opts.sort === "checkin_desc") return b.checkIn.localeCompare(a.checkIn);
    if (opts.sort === "value_desc") return bookingEstimate(b) - bookingEstimate(a);
    if (opts.sort === "room") return a.roomLabel.localeCompare(b.roomLabel, undefined, { numeric: true });
    return a.checkIn.localeCompare(b.checkIn) || a.roomLabel.localeCompare(b.roomLabel, undefined, { numeric: true });
  });

  return filtered;
}

function csvCell(v: string | number) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportBookingsCsv(bookings: SheetBooking[], hotelName: string, today: string) {
  const header = [
    "Booking ID",
    "Status",
    "Room",
    "Guest",
    "Mobile",
    "Email",
    "Check-in",
    "Check-out",
    "Nights",
    "Persons",
    "Meal Plan",
    "Source",
    "Agent",
    "Rate/Night",
    "Est. Total",
    "Advance",
    "ID Note",
    "Extra Service",
  ];
  const rows = bookings.map((b) => [
    b.id,
    b.confirmedAt ? "Confirmed" : "Pending Mail",
    b.roomLabel,
    b.guestName,
    b.guestPhone,
    b.guestEmail || "",
    b.checkIn,
    b.checkOut,
    bookingNights(b),
    b.persons || 1,
    formatHotelMealPlan(b.mealPlan),
    formatHotelBookingSource(b.bookingSource, b.agentName),
    b.agentName || "",
    b.manualRate || 0,
    bookingEstimate(b),
    b.advance || 0,
    b.idNote || "",
    b.extraService || "",
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const slugName = (hotelName || "hotel").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  a.href = url;
  a.download = `${slugName || "hotel"}-bookings-${today}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
