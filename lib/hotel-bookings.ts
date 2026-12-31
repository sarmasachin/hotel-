import { readSharedJson, sharedRevision, writeSharedJson } from "@/lib/shared-store";
import {
  addDateKey,
  isDateKey,
  isoToDateKey,
  istDateKey,
  nightsBetween,
  rangesOverlap,
} from "@/lib/hotel-booking-dates";
import {
  cleanExtraService,
  parseBookingPersons,
  parseHotelMealPlan,
  type HotelMealPlan,
} from "@/lib/hotel-booking-options";
import { listHotelOwnerRooms } from "@/lib/hotel-store";
import { getStayPhase } from "@/lib/hotel-stay";
import { roomIsOutOfOrder, roomMaxGuests } from "@/lib/hotel-room-fields";

export type HotelBooking = {
  id: string;
  slug: string;
  roomToken: string;
  room: string;
  roomLabel: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  checkIn: string;
  checkOut: string;
  mealPlan: HotelMealPlan;
  persons: number;
  extraService: string;
  idNote: string;
  advance: number;
  cancelReason: string;
  status: "booked" | "cancelled" | "checked_in";
  confirmedAt?: number | null;
  createdAt: number;
};

type BookingState = { bookings: HotelBooking[] };

const globalStore = globalThis as typeof globalThis & {
  __rqmHotelBookings?: BookingState;
  __rqmHotelBookingsRev?: string;
};

function normalizeBooking(entry: HotelBooking): HotelBooking {
  return {
    ...entry,
    mealPlan: parseHotelMealPlan(entry.mealPlan) || "EP",
    persons: parseBookingPersons(entry.persons) || 1,
    extraService: cleanExtraService(entry.extraService).slice(0, 120),
    guestEmail: String(entry.guestEmail || "").trim().toLowerCase(),
    idNote: String(entry.idNote || "").trim().slice(0, 80),
    advance: cleanAdvance(entry.advance),
    cancelReason: String(entry.cancelReason || "").trim().slice(0, 120),
  };
}

function cleanAdvance(value: unknown) {
  const amount = Math.round(Number(value || 0));
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.min(500000, amount);
}

function loadState(): BookingState {
  const rev = sharedRevision("hotel-bookings.json");
  if (globalStore.__rqmHotelBookings && globalStore.__rqmHotelBookingsRev === rev) {
    return globalStore.__rqmHotelBookings;
  }
  let state: BookingState = { bookings: [] };
  const parsed = readSharedJson<Partial<BookingState>>("hotel-bookings.json");
  if (parsed) {
    state = {
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings.map((entry) => normalizeBooking(entry)) : [],
    };
  }
  globalStore.__rqmHotelBookings = state;
  globalStore.__rqmHotelBookingsRev = rev;
  return state;
}

function saveState(next: BookingState) {
  globalStore.__rqmHotelBookings = next;
  writeSharedJson("hotel-bookings.json", next);
  globalStore.__rqmHotelBookingsRev = sharedRevision("hotel-bookings.json");
}

function cleanPhone(value: string) {
  return value.replace(/\s/g, "");
}

function stayWindow(room: { checkInAt: string; checkOutAt: string }) {
  const phase = getStayPhase(room);
  if (phase === "checked_out") return null;
  const checkIn = isoToDateKey(room.checkInAt);
  const checkOut = isoToDateKey(room.checkOutAt);
  if (!checkIn || !checkOut || checkOut <= checkIn) return null;
  return { checkIn, checkOut, phase };
}

function activeBookings(slug: string) {
  return loadState()
    .bookings.filter((entry) => entry.slug === slug && entry.status === "booked")
    .map((entry) => normalizeBooking(entry));
}

function findRoom(slug: string, token: string) {
  const hotel = listHotelOwnerRooms(slug);
  return hotel?.rooms.find((room) => room.roomToken === token) || null;
}

function conflictMessage(
  slug: string,
  roomToken: string,
  checkIn: string,
  checkOut: string,
  ignoreId?: string,
) {
  const room = findRoom(slug, roomToken);
  if (!room) return "Room not found.";
  if (roomIsOutOfOrder(room)) return `${room.roomLabel} is out of order.`;
  const stay = stayWindow(room);
  if (stay && rangesOverlap(checkIn, checkOut, stay.checkIn, stay.checkOut)) {
    return `${room.roomLabel} already has a stay from ${stay.checkIn} to ${stay.checkOut}.`;
  }
  const clash = activeBookings(slug).find(
    (entry) =>
      entry.roomToken === roomToken &&
      entry.id !== ignoreId &&
      rangesOverlap(checkIn, checkOut, entry.checkIn, entry.checkOut),
  );
  if (clash) {
    return `${room.roomLabel} is already booked for ${clash.guestName} (${clash.checkIn} to ${clash.checkOut}).`;
  }
  return "";
}

function parseBookingInput(input: {
  roomToken?: string;
  guestName?: string;
  guestPhone?: string;
  guestEmail?: string;
  checkIn?: string;
  checkOut?: string;
  mealPlan?: string;
  persons?: number | string;
  extraService?: string;
  idNote?: string;
  advance?: number | string;
}) {
  const roomToken = String(input.roomToken || "").trim();
  const guestName = String(input.guestName || "").trim();
  const guestPhone = cleanPhone(String(input.guestPhone || ""));
  const guestEmail = String(input.guestEmail || "")
    .trim()
    .toLowerCase();
  const checkIn = String(input.checkIn || "").trim();
  const checkOut = String(input.checkOut || "").trim();
  const mealPlan = parseHotelMealPlan(input.mealPlan);
  const persons = parseBookingPersons(input.persons);
  const extraService = cleanExtraService(input.extraService);
  const idNoteRaw = String(input.idNote || "").trim();
  const idNote = idNoteRaw.slice(0, 80);
  const advanceRaw = input.advance === undefined || input.advance === "" ? 0 : Number(input.advance);
  const advance = Math.round(advanceRaw);
  if (!roomToken) return { ok: false as const, error: "Choose a room." };
  if (guestName.length < 2 || guestName.length > 80) return { ok: false as const, error: "Enter the guest name." };
  if (guestPhone && !/^[6-9]\d{9}$/.test(guestPhone)) {
    return { ok: false as const, error: "Enter a valid 10-digit mobile, or leave it blank." };
  }
  if (guestEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
    return { ok: false as const, error: "Enter a valid guest email, or leave it blank." };
  }
  if (!isDateKey(checkIn) || !isDateKey(checkOut)) return { ok: false as const, error: "Set check-in and check-out dates." };
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) return { ok: false as const, error: "Check-out must be after check-in." };
  if (nights > 30) return { ok: false as const, error: "A booking can be up to 30 nights." };
  if (!mealPlan) return { ok: false as const, error: "Choose a meal plan." };
  if (!persons) return { ok: false as const, error: "Enter number of persons from 1 to 8." };
  if (extraService.length > 120) return { ok: false as const, error: "Extra service can be up to 120 characters." };
  if (idNoteRaw.length > 80) return { ok: false as const, error: "ID note can be up to 80 characters." };
  if (!Number.isFinite(advance) || advance < 0 || advance > 500000) {
    return { ok: false as const, error: "Advance must be ₹0–₹500000." };
  }
  return { ok: true as const, roomToken, guestName, guestPhone, guestEmail, checkIn, checkOut, mealPlan, persons, extraService, idNote, advance };
}

export function listHotelSheet(slug: string) {
  const hotel = listHotelOwnerRooms(slug);
  if (!hotel) return null;
  return {
    rooms: hotel.rooms.map((room) => {
      const stay = stayWindow(room);
      return {
        room: room.room,
        roomLabel: room.roomLabel,
        roomType: room.roomType,
        roomToken: room.roomToken,
        stayPhase: stay?.phase || "checked_out",
        stayCheckIn: stay?.checkIn || "",
        stayCheckOut: stay?.checkOut || "",
        housekeeping: room.housekeeping || "ready",
        roomStatus: room.roomStatus || "available",
        maxGuests: room.maxGuests || 8,
        guestNameMasked: room.guestNameMasked,
      };
    }),
    bookings: activeBookings(slug).map((entry) => ({ ...entry })),
    cancelled: loadState()
      .bookings.filter((entry) => entry.slug === slug && entry.status === "cancelled")
      .map((entry) => normalizeBooking(entry))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20),
  };
}

export function createHotelBooking(
  slug: string,
  input: {
    roomToken?: string;
    guestName?: string;
    guestPhone?: string;
    guestEmail?: string;
    checkIn?: string;
    checkOut?: string;
    mealPlan?: string;
    persons?: number | string;
    extraService?: string;
    idNote?: string;
    advance?: number | string;
  },
) {
  const hotel = listHotelOwnerRooms(slug);
  if (!hotel) return { ok: false as const, error: "Hotel not found." };
  const parsed = parseBookingInput(input);
  if (!parsed.ok) return parsed;
  const room = hotel.rooms.find((entry) => entry.roomToken === parsed.roomToken);
  if (!room) return { ok: false as const, error: "Room not found." };
  if (parsed.persons > roomMaxGuests(room)) {
    return { ok: false as const, error: `${room.roomLabel} allows up to ${roomMaxGuests(room)} guests.` };
  }
  if (parsed.checkIn < istDateKey()) return { ok: false as const, error: "Check-in cannot be in the past." };
  const conflict = conflictMessage(slug, parsed.roomToken, parsed.checkIn, parsed.checkOut);
  if (conflict) return { ok: false as const, error: conflict };
  const booking: HotelBooking = {
    id: `bk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    slug,
    roomToken: room.roomToken,
    room: room.room,
    roomLabel: room.roomLabel,
    guestName: parsed.guestName,
    guestPhone: parsed.guestPhone,
    guestEmail: parsed.guestEmail,
    checkIn: parsed.checkIn,
    checkOut: parsed.checkOut,
    mealPlan: parsed.mealPlan,
    persons: parsed.persons,
    extraService: parsed.extraService,
    idNote: parsed.idNote,
    advance: parsed.advance,
    cancelReason: "",
    status: "booked",
    createdAt: Date.now(),
  };
  const state = loadState();
  saveState({ bookings: [booking, ...state.bookings] });
  return { ok: true as const, booking };
}

export function updateHotelBooking(
  slug: string,
  id: string,
  input: {
    roomToken?: string;
    guestName?: string;
    guestPhone?: string;
    guestEmail?: string;
    checkIn?: string;
    checkOut?: string;
    mealPlan?: string;
    persons?: number | string;
    extraService?: string;
    idNote?: string;
    advance?: number | string;
  },
) {
  const state = loadState();
  const current = state.bookings.find((entry) => entry.slug === slug && entry.id === id && entry.status === "booked");
  if (!current) return { ok: false as const, error: "Booking not found." };
  const parsed = parseBookingInput({
    roomToken: input.roomToken ?? current.roomToken,
    guestName: input.guestName ?? current.guestName,
    guestPhone: input.guestPhone ?? current.guestPhone,
    guestEmail: input.guestEmail ?? current.guestEmail,
    checkIn: input.checkIn ?? current.checkIn,
    checkOut: input.checkOut ?? current.checkOut,
    mealPlan: input.mealPlan ?? current.mealPlan,
    persons: input.persons ?? current.persons,
    extraService: input.extraService ?? current.extraService,
    idNote: input.idNote ?? current.idNote,
    advance: input.advance ?? current.advance,
  });
  if (!parsed.ok) return parsed;
  const room = findRoom(slug, parsed.roomToken);
  if (!room) return { ok: false as const, error: "Room not found." };
  if (parsed.persons > roomMaxGuests(room)) {
    return { ok: false as const, error: `${room.roomLabel} allows up to ${roomMaxGuests(room)} guests.` };
  }
  const conflict = conflictMessage(slug, parsed.roomToken, parsed.checkIn, parsed.checkOut, current.id);
  if (conflict) return { ok: false as const, error: conflict };
  const booking: HotelBooking = {
    ...current,
    roomToken: room.roomToken,
    room: room.room,
    roomLabel: room.roomLabel,
    guestName: parsed.guestName,
    guestPhone: parsed.guestPhone,
    guestEmail: parsed.guestEmail,
    checkIn: parsed.checkIn,
    checkOut: parsed.checkOut,
    mealPlan: parsed.mealPlan,
    persons: parsed.persons,
    extraService: parsed.extraService,
    idNote: parsed.idNote,
    advance: parsed.advance,
  };
  saveState({
    bookings: state.bookings.map((entry) => (entry.id === current.id ? booking : entry)),
  });
  return { ok: true as const, booking };
}

export function markHotelBookingCheckedIn(slug: string, id: string) {
  const state = loadState();
  const current = state.bookings.find((entry) => entry.slug === slug && entry.id === id && entry.status === "booked");
  if (!current) return { ok: false as const, error: "Booking not found." };
  const booking = { ...normalizeBooking(current), status: "checked_in" as const };
  saveState({
    bookings: state.bookings.map((entry) => (entry.id === current.id ? booking : entry)),
  });
  return { ok: true as const, booking };
}

export function findHotelBooking(slug: string, id: string) {
  const current = loadState().bookings.find((entry) => entry.slug === slug && entry.id === id && entry.status === "booked");
  return current ? normalizeBooking(current) : null;
}

export function cancelHotelBooking(slug: string, id: string, reasonRaw?: string) {
  const state = loadState();
  const current = state.bookings.find((entry) => entry.slug === slug && entry.id === id && entry.status === "booked");
  if (!current) return { ok: false as const, error: "Booking not found." };
  const cancelReason = String(reasonRaw || "")
    .trim()
    .slice(0, 120);
  if (cancelReason.length < 3) return { ok: false as const, error: "Enter a cancel reason." };
  const booking = { ...normalizeBooking(current), status: "cancelled" as const, cancelReason };
  saveState({
    bookings: state.bookings.map((entry) => (entry.id === current.id ? booking : entry)),
  });
  return { ok: true as const, booking };
}

export function removeHotelBookingsForSlug(slug: string) {
  const key = slug.trim().toLowerCase();
  const state = loadState();
  saveState({ bookings: state.bookings.filter((entry) => entry.slug !== key) });
}

export function defaultSheetRange(start: string, days = 14) {
  return Array.from({ length: days }, (_, index) => addDateKey(start, index));
}

export function hotelBookingRows() {
  return loadState().bookings;
}

export function saveHotelBookingRows(bookings: HotelBooking[]) {
  saveState({ bookings });
}

export function findHotelBookingById(slug: string, id: string) {
  return loadState().bookings.find((b) => b.slug === slug && b.id === id) || null;
}

export function markHotelBookingConfirmed(slug: string, id: string) {
  const state = loadState();
  const cur = state.bookings.find((b) => b.slug === slug && b.id === id && b.status === "booked");
  if (!cur) return null;
  const booking = { ...normalizeBooking(cur), confirmedAt: cur.confirmedAt || Date.now() };
  saveState({ bookings: state.bookings.map((b) => (b.id === cur.id ? booking : b)) });
  return booking;
}
