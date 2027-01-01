import {
  formatHotelRupee,
  type HotelRoomType,
  type RoomFolioExtra,
} from "@/lib/demo-hotel";
import { getDemoHotel } from "@/lib/hotel-store";
import { listKitchenTickets } from "@/lib/kitchen-orders";
import { DEFAULT_HOTEL_RATES, hotelGstPercent, hotelRateForType } from "@/lib/hotel-billing-settings";
import { calculateDynamicRoomCharge } from "@/lib/hotel-pricing";

export type FolioPayMethod = "cash" | "upi" | "card" | "split";
export type FolioSplitPart = { method: "cash" | "upi" | "card"; amount: number };

export type FolioExtra = RoomFolioExtra;

export type FolioLine = {
  kind: "room" | "room_service" | "extra";
  id: string;
  label: string;
  qty: number;
  unit: number;
  amount: number;
};

export type StayFolio = {
  slug: string;
  roomToken: string;
  stayId: string;
  room: string;
  roomLabel: string;
  roomType: HotelRoomType | string;
  guestName: string;
  guestEmail: string;
  checkInAt: string;
  checkOutAt: string;
  nights: number;
  nightlyRate: number;
  taxPercent: number;
  lines: FolioLine[];
  roomCharge: number;
  roomServiceTotal: number;
  extrasTotal: number;
  subtotal: number;
  discount: number;
  discountReason: string;
  taxableSubtotal: number;
  tax: number;
  grandTotal: number;
  advance: number;
  remaining: number;
  settled: boolean;
  settledAt: string | null;
  settledMethod: FolioPayMethod | null;
  splitPayments: FolioSplitPart[];
  billId: string | null;
  currencyLabel: (n: number) => string;
};

export const FOLIO_TAX_PERCENT = 5;

export { DEFAULT_HOTEL_RATES as defaultNightlyRates } from "@/lib/hotel-billing-settings";

export function nightlyRateForType(roomType?: string | null, slug?: string) {
  if (slug) return hotelRateForType(slug, roomType);
  const key = (roomType || "Standard") as HotelRoomType;
  return DEFAULT_HOTEL_RATES[key] || DEFAULT_HOTEL_RATES.Standard;
}

export function parseFolioPayMethod(raw: unknown): FolioPayMethod | null {
  const value = String(raw || "")
    .trim()
    .toLowerCase();
  if (value === "cash" || value === "upi" || value === "card" || value === "split") return value;
  return null;
}

export function stayNights(checkInAt: string, checkOutAt: string) {
  const start = Date.parse(checkInAt);
  const end = Date.parse(checkOutAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 1;
  const nights = Math.ceil((end - start) / (24 * 60 * 60 * 1000));
  return Math.max(1, Math.min(60, nights));
}

export type RoomFolioState = {
  nightlyRate: number;
  advance: number;
  discount?: number;
  discountReason?: string;
  extras: FolioExtra[];
  settledAt: string | null;
  settledMethod: FolioPayMethod | null;
  splitPayments?: FolioSplitPart[];
  billId: string | null;
};

export type StayFolioPublic = Omit<StayFolio, "currencyLabel" | "guestName" | "guestEmail"> & {
  guestNameMasked: string;
  guestEmailMasked: string;
  grandTotalLabel: string;
  remainingLabel: string;
  advanceLabel: string;
};

function roundMoney(n: number) {
  return Math.round(n);
}

/** Build live folio for a room stay (active or last settled snapshot source). */
export function buildStayFolio(
  slug: string,
  token: string,
  state: RoomFolioState,
): StayFolio | null {
  const hotel = getDemoHotel(slug, token);
  if (!hotel) return null;

  const nights = stayNights(hotel.checkInAt, hotel.checkOutAt);
  const priced = calculateDynamicRoomCharge(
    slug,
    hotel.roomType,
    hotel.checkInAt,
    nights,
    state.nightlyRate > 0 ? state.nightlyRate : undefined,
  );
  const nightlyRate = priced.nightlyRate;
  const roomCharge = priced.roomCharge;

  const lines: FolioLine[] = [
    {
      kind: "room",
      id: `room-${hotel.room}`,
      label: `${hotel.roomLabel} · ${hotel.roomType || "Standard"} × ${nights} night${nights === 1 ? "" : "s"}${priced.labelSuffix}`,
      qty: nights,
      unit: nightlyRate,
      amount: roomCharge,
    },
  ];

  const tickets = listKitchenTickets(slug).filter((ticket) => {
    if (ticket.cancelled || ticket.refunded) return false;
    if (ticket.paidBy !== "room-folio") return false;
    if (ticket.stayId && ticket.stayId === hotel.stayId) return true;
    if (ticket.roomToken && ticket.roomToken === hotel.roomToken) {
      return ticket.placedAt >= Date.parse(hotel.checkInAt);
    }
    return ticket.table === hotel.room && ticket.placedAt >= Date.parse(hotel.checkInAt);
  });

  let roomServiceTotal = 0;
  for (const ticket of tickets) {
    roomServiceTotal += ticket.total;
    const summary = Array.isArray(ticket.lines) && ticket.lines.length > 0
      ? ticket.lines.map((item) => `${item.qty}× ${item.name}`).join(", ")
      : "";
    const shortSummary = summary.length > 140 ? `${summary.slice(0, 137)}…` : summary;
    lines.push({
      kind: "room_service",
      id: ticket.id,
      label: shortSummary ? `Room service ${ticket.id} (${shortSummary})` : `Room service ${ticket.id}`,
      qty: 1,
      unit: ticket.total,
      amount: ticket.total,
    });
  }
  roomServiceTotal = roundMoney(roomServiceTotal);

  let extrasTotal = 0;
  for (const extra of state.extras) {
    extrasTotal += extra.amount;
    lines.push({
      kind: "extra",
      id: extra.id,
      label: extra.label,
      qty: 1,
      unit: extra.amount,
      amount: extra.amount,
    });
  }
  extrasTotal = roundMoney(extrasTotal);

  const subtotal = roundMoney(roomCharge + roomServiceTotal + extrasTotal);
  const discount = Math.min(subtotal, Math.max(0, roundMoney(state.discount || 0)));
  const discountReason = String(state.discountReason || "").trim().slice(0, 80);
  const taxableSubtotal = Math.max(0, roundMoney(subtotal - discount));
  const taxPercent = hotelGstPercent(slug);
  const tax = roundMoney((taxableSubtotal * taxPercent) / 100);
  const grandTotal = roundMoney(taxableSubtotal + tax);
  const advance = Math.max(0, roundMoney(state.advance));
  const settled = Boolean(state.settledAt);
  // Settled = remaining collected at desk (cash/UPI/card/split).
  const remaining = settled ? 0 : Math.max(0, grandTotal - advance);

  return {
    slug,
    roomToken: hotel.roomToken,
    stayId: hotel.stayId,
    room: hotel.room,
    roomLabel: hotel.roomLabel,
    roomType: hotel.roomType || "Standard",
    guestName: hotel.guestName,
    guestEmail: hotel.guestEmail,
    checkInAt: hotel.checkInAt,
    checkOutAt: hotel.checkOutAt,
    nights,
    nightlyRate,
    taxPercent,
    lines,
    roomCharge,
    roomServiceTotal,
    extrasTotal,
    subtotal,
    discount,
    discountReason,
    taxableSubtotal,
    tax,
    grandTotal,
    advance,
    remaining,
    settled,
    settledAt: state.settledAt,
    settledMethod: state.settledMethod,
    splitPayments: Array.isArray(state.splitPayments) ? state.splitPayments : [],
    billId: state.billId,
    currencyLabel: formatHotelRupee,
  };
}

export function toPublicFolio(
  folio: StayFolio,
  masks: { guestNameMasked: string; guestEmailMasked: string },
): StayFolioPublic {
  return {
    slug: folio.slug,
    roomToken: folio.roomToken,
    stayId: folio.stayId,
    room: folio.room,
    roomLabel: folio.roomLabel,
    roomType: folio.roomType,
    checkInAt: folio.checkInAt,
    checkOutAt: folio.checkOutAt,
    nights: folio.nights,
    nightlyRate: folio.nightlyRate,
    taxPercent: folio.taxPercent,
    lines: folio.lines,
    roomCharge: folio.roomCharge,
    roomServiceTotal: folio.roomServiceTotal,
    extrasTotal: folio.extrasTotal,
    subtotal: folio.subtotal,
    discount: folio.discount,
    discountReason: folio.discountReason,
    taxableSubtotal: folio.taxableSubtotal,
    tax: folio.tax,
    grandTotal: folio.grandTotal,
    advance: folio.advance,
    remaining: folio.remaining,
    settled: folio.settled,
    settledAt: folio.settledAt,
    settledMethod: folio.settledMethod,
    splitPayments: folio.splitPayments,
    billId: folio.billId,
    guestNameMasked: masks.guestNameMasked,
    guestEmailMasked: masks.guestEmailMasked,
    grandTotalLabel: formatHotelRupee(folio.grandTotal),
    remainingLabel: formatHotelRupee(folio.remaining),
    advanceLabel: formatHotelRupee(folio.advance),
  };
}

