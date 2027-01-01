import { addDateKey } from "@/lib/hotel-booking-dates";
import type { SheetBooking, SheetRoom } from "@/components/hotel/HotelOwnerSheetGrid";
import type { SheetFormState } from "@/components/hotel/HotelOwnerSheetForm";

export const EMPTY_SHEET_FORM: SheetFormState = {
  id: "",
  roomToken: "",
  guestName: "",
  guestPhone: "",
  guestEmail: "",
  checkIn: "",
  checkOut: "",
  mealPlan: "EP",
  persons: "2",
  extraService: "",
  idNote: "",
  advance: "0",
  bookingSource: "direct",
  agentName: "",
  manualRate: "",
};

export function createSheetForm(rooms: SheetRoom[], today: string, roomToken = "", checkIn = today): SheetFormState {
  const start = checkIn < today ? today : checkIn;
  return {
    ...EMPTY_SHEET_FORM,
    roomToken: roomToken || rooms.find((room) => room.roomStatus !== "out_of_order")?.roomToken || rooms[0]?.roomToken || "",
    checkIn: start,
    checkOut: addDateKey(start, 1),
  };
}

export function bookingToSheetForm(booking: SheetBooking): SheetFormState {
  return {
    id: booking.id,
    roomToken: booking.roomToken,
    guestName: booking.guestName,
    guestPhone: booking.guestPhone,
    guestEmail: booking.guestEmail || "",
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    mealPlan: booking.mealPlan || "EP",
    persons: String(booking.persons || 1),
    extraService: booking.extraService || "",
    idNote: booking.idNote || "",
    advance: String(booking.advance || 0),
    bookingSource: booking.bookingSource === "travel_agent" ? "travel_agent" : "direct",
    agentName: booking.agentName || "",
    manualRate: booking.manualRate && booking.manualRate > 0 ? String(booking.manualRate) : "",
  };
}

export function sheetFormPayload(slug: string, form: SheetFormState) {
  return {
    slug,
    action: form.id ? "update" : "create",
    id: form.id || undefined,
    roomToken: form.roomToken,
    guestName: form.guestName,
    guestPhone: form.guestPhone,
    guestEmail: form.guestEmail,
    checkIn: form.checkIn,
    checkOut: form.checkOut,
    mealPlan: form.mealPlan,
    persons: Number(form.persons),
    extraService: form.extraService,
    idNote: form.idNote,
    advance: Number(form.advance || 0),
    bookingSource: form.bookingSource,
    agentName: form.bookingSource === "travel_agent" ? form.agentName : "",
    manualRate: form.manualRate.trim() === "" ? "" : Number(form.manualRate),
  };
}
