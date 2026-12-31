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

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function applyHotelClock(when: Date, clock: string) {
  const parsed = parseHotelClock(clock) || DEFAULT_CHECK_OUT_TIME;
  const [hour, minute] = parsed.split(":").map(Number);
  const ist = new Date(when.getTime() + IST_OFFSET_MS);
  const utcMs = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), hour, minute, 0, 0) - IST_OFFSET_MS;
  return new Date(utcMs);
}
