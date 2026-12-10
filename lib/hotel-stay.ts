import type { DemoHotel } from "@/lib/demo-hotel";

export type StayPhase = "not_started" | "active" | "checked_out";

export function getStayPhase(hotel: Pick<DemoHotel, "checkInAt" | "checkOutAt">, now = Date.now()): StayPhase {
  const start = Date.parse(hotel.checkInAt);
  const end = Date.parse(hotel.checkOutAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return "checked_out";
  if (now < start) return "not_started";
  if (now >= end) return "checked_out";
  return "active";
}

export function stayGateError(phase: StayPhase) {
  if (phase === "not_started") {
    return "Check-in is not open yet. Try again after your check-in time.";
  }
  if (phase === "checked_out") {
    return "This stay has ended. Details stay locked until the next check-in.";
  }
  return "";
}

export function assertStayActive(hotel: Pick<DemoHotel, "checkInAt" | "checkOutAt">, now = Date.now()) {
  const phase = getStayPhase(hotel, now);
  if (phase === "active") return { ok: true as const, phase };
  return { ok: false as const, phase, error: stayGateError(phase) };
}
