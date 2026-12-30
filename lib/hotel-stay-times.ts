export const DEFAULT_CHECK_IN_TIME = "14:00";
export const DEFAULT_CHECK_OUT_TIME = "11:00";

export function parseHotelClock(value: unknown) {
  if (typeof value !== "string") return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  return match ? `${match[1]}:${match[2]}` : null;
}

export function hotelClockOrDefault(value: unknown, fallback: string) {
  return parseHotelClock(value) || fallback;
}

export function applyHotelClock(when: Date, clock: string) {
  const parsed = parseHotelClock(clock) || DEFAULT_CHECK_OUT_TIME;
  const [hour, minute] = parsed.split(":").map(Number);
  const next = new Date(when);
  next.setHours(hour, minute, 0, 0);
  return next;
}
