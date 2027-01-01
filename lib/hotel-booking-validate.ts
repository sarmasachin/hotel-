import { isDateKey, nightsBetween } from "@/lib/hotel-booking-dates";
import {
  cleanExtraService,
  parseBookingPersons,
  parseHotelBookingSource,
  parseHotelMealPlan,
  type HotelBookingSource,
  type HotelMealPlan,
} from "@/lib/hotel-booking-options";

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
  bookingSource: HotelBookingSource;
  agentName: string;
  manualRate: number;
  cancelReason: string;
  status: "booked" | "cancelled" | "checked_in";
  confirmedAt?: number | null;
  createdAt: number;
};

export type HotelBookingInput = {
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
  bookingSource?: string;
  agentName?: string;
  manualRate?: number | string;
};

export function cleanManualRate(value: unknown) {
  const rate = Math.round(Number(value || 0));
  if (!Number.isFinite(rate) || rate < 500 || rate > 200000) return 0;
  return rate;
}

export function cleanAdvance(value: unknown) {
  const amount = Math.round(Number(value || 0));
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.min(500000, amount);
}

function cleanPhone(value: string) {
  return value.replace(/\s/g, "");
}

export function normalizeBooking(entry: HotelBooking): HotelBooking {
  const bookingSource = parseHotelBookingSource(entry.bookingSource) || "direct";
  return {
    ...entry,
    mealPlan: parseHotelMealPlan(entry.mealPlan) || "EP",
    persons: parseBookingPersons(entry.persons) || 1,
    extraService: cleanExtraService(entry.extraService).slice(0, 120),
    guestEmail: String(entry.guestEmail || "").trim().toLowerCase(),
    idNote: String(entry.idNote || "").trim().slice(0, 80),
    advance: cleanAdvance(entry.advance),
    bookingSource,
    agentName: bookingSource === "travel_agent" ? String(entry.agentName || "").trim().slice(0, 80) : "",
    manualRate: cleanManualRate(entry.manualRate),
    cancelReason: String(entry.cancelReason || "").trim().slice(0, 120),
  };
}

export function parseBookingInput(input: HotelBookingInput, options?: { requireManualRate?: boolean }) {
  const roomToken = String(input.roomToken || "").trim();
  const guestName = String(input.guestName || "").trim();
  const guestPhone = cleanPhone(String(input.guestPhone || ""));
  const guestEmail = String(input.guestEmail || "").trim().toLowerCase();
  const checkIn = String(input.checkIn || "").trim();
  const checkOut = String(input.checkOut || "").trim();
  const mealPlan = parseHotelMealPlan(input.mealPlan);
  const persons = parseBookingPersons(input.persons);
  const extraService = cleanExtraService(input.extraService);
  const idNoteRaw = String(input.idNote || "").trim();
  const idNote = idNoteRaw.slice(0, 80);
  const advanceRaw = input.advance === undefined || input.advance === "" ? 0 : Number(input.advance);
  const advance = Math.round(advanceRaw);
  const bookingSource = parseHotelBookingSource(input.bookingSource);
  const agentNameRaw = String(input.agentName || "").trim().replace(/\s+/g, " ");
  const rawRateText = input.manualRate === undefined || input.manualRate === null ? "" : String(input.manualRate).trim();
  const manualRate = rawRateText === "" ? 0 : Math.round(Number(rawRateText));
  if (!roomToken) return { ok: false as const, error: "Choose a room." };
  if (!bookingSource) return { ok: false as const, error: "Choose Direct booking or Travel agent booking." };
  if (bookingSource === "travel_agent" && (agentNameRaw.length < 2 || agentNameRaw.length > 80)) {
    return { ok: false as const, error: "Enter the travel agent name (2–80 characters)." };
  }
  const agentName = bookingSource === "travel_agent" ? agentNameRaw.slice(0, 80) : "";
  if (options?.requireManualRate || rawRateText !== "") {
    if (!Number.isFinite(manualRate) || manualRate < 500 || manualRate > 200000) {
      return { ok: false as const, error: "Enter the nightly price manually (₹500–₹2,00,000)." };
    }
  }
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
  if (!persons) return { ok: false as const, error: "Enter number of persons from 1 to 2." };
  if (extraService.length > 120) return { ok: false as const, error: "Extra service can be up to 120 characters." };
  if (idNoteRaw.length > 80) return { ok: false as const, error: "ID note can be up to 80 characters." };
  if (!Number.isFinite(advance) || advance < 0 || advance > 500000) {
    return { ok: false as const, error: "Advance must be ₹0–₹500000." };
  }
  return {
    ok: true as const,
    roomToken,
    guestName,
    guestPhone,
    guestEmail,
    checkIn,
    checkOut,
    mealPlan,
    persons,
    extraService,
    idNote,
    advance,
    bookingSource,
    agentName,
    manualRate,
  };
}
