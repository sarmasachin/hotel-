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
    extras: Array.isArray(room.folioExtras) ? room.folioExtras.map((e) => ({ ...e })) : [],
    settledAt: room.folioSettledAt || null,
    settledMethod: room.folioSettledMethod || null,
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

export function settleRoomFolio(
  slug: string,
  token: string,
  input: { method?: string; bill?: Record<string, unknown> },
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
  if (method !== "cash" && method !== "upi" && method !== "card") {
    return { ok: false as const, error: "Choose cash, UPI, or card." };
  }
  const billId = `BILL-${room.room}-${Date.now().toString(36).toUpperCase()}`;
  room.folioSettledAt = new Date().toISOString();
  room.folioSettledMethod = method;
  room.folioBillId = billId;
  if (input.bill && typeof input.bill === "object") {
    room.lastFolioBill = {
      ...input.bill,
      billId,
      settled: true,
      settledAt: room.folioSettledAt,
      settledMethod: method,
      remaining: 0,
      remainingLabel: "₹0",
    };
  }
  persistCustomHotel(slug);
  return {
    ok: true as const,
    room: roomSnapshot(room),
    billId,
    settledAt: room.folioSettledAt,
    settledMethod: method,
  };
}
