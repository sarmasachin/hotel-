import { hotels, persistCustomHotel } from "@/lib/hotel-store";
import {
  hotelRoomTypeOptions,
  parseHotelRoomType,
  type HotelRoomType,
} from "@/lib/hotel-types";

export const DEFAULT_HOTEL_RATES: Record<HotelRoomType, number> = {
  Standard: 2999,
  Deluxe: 4499,
  Suite: 6999,
  Family: 5499,
  Premium: 5999,
};

export type HotelBillingSettings = {
  roomRates: Record<HotelRoomType, number>;
  gstPercent: number;
  gstin: string;
  upiId: string;
};

function cleanRate(value: unknown, fallback: number) {
  const rate = Math.round(Number(value));
  if (!Number.isFinite(rate) || rate < 500 || rate > 200000) return fallback;
  return rate;
}

export function getHotelBillingSettings(slug: string): HotelBillingSettings | null {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const roomRates = { ...DEFAULT_HOTEL_RATES };
  for (const type of hotelRoomTypeOptions) {
    roomRates[type] = cleanRate(found.roomRates?.[type], DEFAULT_HOTEL_RATES[type]);
  }
  const gstPercent =
    typeof found.gstPercent === "number" && Number.isFinite(found.gstPercent)
      ? Math.min(28, Math.max(0, Math.round(found.gstPercent)))
      : 5;
  return {
    roomRates,
    gstPercent,
    gstin: typeof found.gstin === "string" ? found.gstin : "",
    upiId: typeof found.upiId === "string" ? found.upiId : "",
  };
}

export function hotelRateForType(slug: string, roomType?: string | null) {
  const settings = getHotelBillingSettings(slug);
  const type = parseHotelRoomType(roomType) || "Standard";
  return settings?.roomRates[type] || DEFAULT_HOTEL_RATES[type];
}

export function hotelGstPercent(slug: string) {
  return getHotelBillingSettings(slug)?.gstPercent ?? 5;
}

export function updateHotelBillingSettings(
  slug: string,
  patch: {
    roomRates?: Partial<Record<string, unknown>>;
    gstPercent?: unknown;
    gstin?: unknown;
    upiId?: unknown;
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const current = getHotelBillingSettings(slug);
  if (!current) return null;

  if (patch.roomRates && typeof patch.roomRates === "object") {
    const next = { ...current.roomRates };
    for (const type of hotelRoomTypeOptions) {
      if (patch.roomRates[type] === undefined) continue;
      const rate = Math.round(Number(patch.roomRates[type]));
      if (!Number.isFinite(rate) || rate < 500 || rate > 200000) return null;
      next[type] = rate;
    }
    found.roomRates = next;
  }

  if (patch.gstPercent !== undefined) {
    const gstPercent = Math.round(Number(patch.gstPercent));
    if (!Number.isFinite(gstPercent) || gstPercent < 0 || gstPercent > 28) return null;
    found.gstPercent = gstPercent;
  }

  if (patch.gstin !== undefined) {
    const gstin = String(patch.gstin || "")
      .trim()
      .toUpperCase();
    if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) return null;
    found.gstin = gstin;
  }

  if (patch.upiId !== undefined) {
    const upiId = String(patch.upiId || "").trim();
    if (upiId && !/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/.test(upiId)) return null;
    found.upiId = upiId;
  }

  persistCustomHotel(slug);
  return getHotelBillingSettings(slug);
}
