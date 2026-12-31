import { appendHotelBillHistory, type BillHistoryLine, type BillSplitEntry } from "@/lib/hotel-bill-history";
import { hotels, persistCustomHotel } from "@/lib/hotel-store";
import { roomSnapshot } from "@/lib/hotel-room-view";
import type { RoomFolioExtra } from "@/lib/hotel-types";

export function readRoomFolioFields(slug: string, token: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return null;
  const rate =
    typeof room.nightlyRate === "number" && room.nightlyRate > 0
      ? Math.round(room.nightlyRate)
      : 0;
  return {
    room,
    nightlyRate: rate,
    advance: Math.max(0, Math.round(room.folioAdvance || 0)),
    discount: Math.max(0, Math.round(room.folioDiscount || 0)),
    discountReason: String(room.folioDiscountReason || "").trim().slice(0, 80),
    extras: Array.isArray(room.folioExtras) ? room.folioExtras.map((e) => ({ ...e })) : [],
    settledAt: room.folioSettledAt || null,
    settledMethod: room.folioSettledMethod || null,
    splitPayments: Array.isArray(room.folioSplitPayments) ? room.folioSplitPayments : [],
    billId: room.folioBillId || null,
    lastBill: room.lastFolioBill || null,
  };
}

export function isRoomFolioSettled(slug: string, token: string) {
  const fields = readRoomFolioFields(slug, token);
  return Boolean(fields?.settledAt);
}

export function setRoomNightlyRate(slug: string, token: string, rateRaw: unknown) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const rate = Math.round(Number(rateRaw));
  if (!Number.isFinite(rate) || rate < 500 || rate > 200000) {
    return { ok: false as const, error: "Nightly rate must be ₹500–₹200000." };
  }
  room.nightlyRate = rate;
  persistCustomHotel(slug);
  return { ok: true as const, room: roomSnapshot(room), nightlyRate: rate };
}

export function setRoomFolioAdvance(slug: string, token: string, amountRaw: unknown) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const amount = Math.round(Number(amountRaw));
  if (!Number.isFinite(amount) || amount < 0 || amount > 500000) {
    return { ok: false as const, error: "Advance must be ₹0–₹500000." };
  }
  room.folioAdvance = amount;
  persistCustomHotel(slug);
  return { ok: true as const, room: roomSnapshot(room), advance: amount };
}

export function addRoomFolioExtra(
  slug: string,
  token: string,
  input: { label?: string; amount?: number },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const label = (input.label || "").trim();
  const amount = Math.round(Number(input.amount));
  if (label.length < 2 || label.length > 80) {
    return { ok: false as const, error: "Extra label must be 2–80 characters." };
  }
  if (!Number.isFinite(amount) || amount < 1 || amount > 100000) {
    return { ok: false as const, error: "Extra amount must be ₹1–₹100000." };
  }
  if (!Array.isArray(room.folioExtras)) room.folioExtras = [];
  if (room.folioExtras.length >= 20) {
    return { ok: false as const, error: "Extra limit reached (20)." };
  }
  const extra: RoomFolioExtra = {
    id: `fx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    amount,
  };
  room.folioExtras = [...room.folioExtras, extra];
  persistCustomHotel(slug);
  return { ok: true as const, extra, room: roomSnapshot(room) };
}

export function removeRoomFolioExtra(slug: string, token: string, extraId: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const id = extraId.trim();
  if (!id || !Array.isArray(room.folioExtras)) {
    return { ok: false as const, error: "Extra not found." };
  }
  const next = room.folioExtras.filter((entry) => entry.id !== id);
  if (next.length === room.folioExtras.length) {
    return { ok: false as const, error: "Extra not found." };
  }
  room.folioExtras = next;
  persistCustomHotel(slug);
  return { ok: true as const, room: roomSnapshot(room) };
}

export function setRoomFolioDiscount(
  slug: string,
  token: string,
  amountRaw: unknown,
  reasonRaw?: unknown,
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const amount = Math.round(Number(amountRaw));
  if (!Number.isFinite(amount) || amount < 0 || amount > 500000) {
    return { ok: false as const, error: "Discount must be ₹0–₹500000." };
  }
  const reason = String(reasonRaw || "").replace(/\s+/g, " ").trim().slice(0, 80);
  room.folioDiscount = amount;
  room.folioDiscountReason = amount > 0 ? reason : "";
  persistCustomHotel(slug);
  return { ok: true as const, room: roomSnapshot(room), discount: amount, discountReason: room.folioDiscountReason };
}

export function settleRoomFolio(
  slug: string,
  token: string,
  input: { method?: string; splitPayments?: unknown; remaining?: number; bill?: Record<string, unknown> },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const room = found.rooms.find((entry) => entry.roomToken === token.trim());
  if (!room) return { ok: false as const, error: "Room not found." };
  if (room.folioSettledAt) {
    return { ok: false as const, error: "Bill already settled." };
  }
  const method = String(input.method || "")
    .trim()
    .toLowerCase();
  if (method !== "cash" && method !== "upi" && method !== "card" && method !== "split") {
    return { ok: false as const, error: "Choose cash, UPI, card, or split payment." };
  }
  let splitPayments: BillSplitEntry[] = [];
  if (method === "split") {
    if (!Array.isArray(input.splitPayments)) {
      return { ok: false as const, error: "Enter valid split payment amounts." };
    }
    const clean: BillSplitEntry[] = [];
    for (const raw of input.splitPayments) {
      if (!raw || typeof raw !== "object") continue;
      const part = raw as { method?: unknown; amount?: unknown };
      const pm = String(part.method || "").trim().toLowerCase();
      const amt = Math.round(Number(part.amount || 0));
      if ((pm === "cash" || pm === "upi" || pm === "card") && Number.isFinite(amt) && amt > 0) {
        clean.push({ method: pm, amount: amt });
      }
    }
    const sum = clean.reduce((s, p) => s + p.amount, 0);
    const expected = Math.max(0, Math.round(Number(input.remaining || 0)));
    if (clean.length < 2 || (expected > 0 && sum !== expected)) {
      return {
        ok: false as const,
        error: `Split payment amounts must add up to ₹${expected.toLocaleString("en-IN")} across at least 2 methods.`,
      };
    }
    splitPayments = clean;
  }
  const billId = `BILL-${room.room}-${Date.now().toString(36).toUpperCase()}`;
  const settledAt = new Date().toISOString();
  room.folioSettledAt = settledAt;
  room.folioSettledMethod = method;
  room.folioSplitPayments = splitPayments;
  room.folioBillId = billId;
  if (input.bill && typeof input.bill === "object") {
    const b = input.bill;
    room.lastFolioBill = {
      ...b,
      billId,
      settled: true,
      settledAt,
      settledMethod: method,
      splitPayments,
      remaining: 0,
      remainingLabel: "₹0",
    };
    appendHotelBillHistory({
      billId,
      slug,
      roomToken: room.roomToken,
      roomLabel: room.roomLabel,
      roomType: String(b.roomType || room.roomType || "Standard"),
      stayId: String(b.stayId || room.stayId || ""),
      guestName: String(b.guestName || room.guestName || ""),
      guestPhone: String(b.guestPhone || room.guestPhone || ""),
      guestEmail: String(b.guestEmail || room.guestEmail || ""),
      checkInAt: String(b.checkInAt || room.checkInAt || ""),
      checkOutAt: String(b.checkOutAt || room.checkOutAt || ""),
      nights: Number(b.nights || 1),
      nightlyRate: Number(b.nightlyRate || 0),
      roomCharge: Number(b.roomCharge || 0),
      roomServiceTotal: Number(b.roomServiceTotal || 0),
      extrasTotal: Number(b.extrasTotal || 0),
      subtotal: Number(b.subtotal || 0),
      discount: Number(b.discount || 0),
      discountReason: String(b.discountReason || ""),
      taxableSubtotal: Number(b.taxableSubtotal ?? b.subtotal ?? 0),
      taxPercent: Number(b.taxPercent || 0),
      tax: Number(b.tax || 0),
      grandTotal: Number(b.grandTotal || 0),
      advance: Number(b.advance || 0),
      settledAt,
      settledMethod: method,
      splitPayments,
      lines: Array.isArray(b.lines) ? (b.lines as BillHistoryLine[]) : [],
    });
  }
  persistCustomHotel(slug);
  return {
    ok: true as const,
    room: roomSnapshot(room),
    billId,
    settledAt,
    settledMethod: method,
    splitPayments,
  };
}
