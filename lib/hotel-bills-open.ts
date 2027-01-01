import { listFrontDeskRooms } from "@/lib/hotel-store";
import { getGuestBillPayload } from "@/lib/hotel-guest-bill";
import { getStayPhase } from "@/lib/hotel-stay";
import type { BillHistoryLine, BillSplitEntry } from "@/lib/hotel-bill-history";

export type OpenBillRecord = {
  roomToken: string;
  roomLabel: string;
  roomType: string;
  stayId: string;
  billId: string | null;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  checkInAt: string;
  checkOutAt: string;
  nights: number;
  nightlyRate: number;
  roomCharge: number;
  roomServiceTotal: number;
  extrasTotal: number;
  subtotal: number;
  discount: number;
  discountReason: string;
  taxableSubtotal: number;
  taxPercent: number;
  tax: number;
  grandTotal: number;
  advance: number;
  remaining: number;
  settled: boolean;
  settledAt: string | null;
  settledMethod: string | null;
  splitPayments: BillSplitEntry[];
  lines: BillHistoryLine[];
};

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function istDateFromMs(ms: number) {
  const d = new Date(ms + IST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function isIsoTodayIst(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return false;
  return istDateFromMs(ms) === istDateFromMs(now);
}

/** Owner-authenticated live open stay folios with full guest & line-item details. */
export function listHotelOpenBills(slug: string, now = Date.now()): OpenBillRecord[] {
  const property = listFrontDeskRooms(slug);
  if (!property) return [];

  const records: OpenBillRecord[] = [];
  for (const room of property.rooms) {
    if (getStayPhase(room, now) !== "active") continue;
    const payload = getGuestBillPayload(slug, room.roomToken);
    if (!payload) continue;
    const { folio, guest } = payload;
    if (folio.settled) continue;

    records.push({
      roomToken: payload.room.roomToken,
      roomLabel: payload.room.roomLabel,
      roomType: payload.room.roomType || "Standard",
      stayId: payload.room.stayId,
      billId: folio.billId || null,
      guestName: guest.name || "Guest",
      guestPhone: guest.phone || "",
      guestEmail: /^vacant\./i.test((guest.email || "").trim()) ? "" : guest.email || "",
      checkInAt: payload.room.checkInAt || "",
      checkOutAt: payload.room.checkOutAt || "",
      nights: Number(folio.nights) || 1,
      nightlyRate: Number(folio.nightlyRate) || 0,
      roomCharge: Number(folio.roomCharge) || 0,
      roomServiceTotal: Number(folio.roomServiceTotal) || 0,
      extrasTotal: Number(folio.extrasTotal) || 0,
      subtotal: Number(folio.subtotal) || 0,
      discount: Number(folio.discount) || 0,
      discountReason: folio.discountReason || "",
      taxableSubtotal: Number(folio.taxableSubtotal) || 0,
      taxPercent: Number(folio.taxPercent) || 0,
      tax: Number(folio.tax) || 0,
      grandTotal: Number(folio.grandTotal) || 0,
      advance: Number(folio.advance) || 0,
      remaining: Math.max(0, Number(folio.remaining) || 0),
      settled: Boolean(folio.settled),
      settledAt: folio.settledAt || null,
      settledMethod: folio.settledMethod || null,
      splitPayments: Array.isArray(folio.splitPayments) ? folio.splitPayments : [],
      lines: Array.isArray(folio.lines) ? folio.lines : [],
    });
  }

  return records.sort((a, b) => {
    if (b.remaining !== a.remaining) return b.remaining - a.remaining;
    return a.roomLabel.localeCompare(b.roomLabel, undefined, { numeric: true });
  });
}
