import { hotelRateForType } from "@/lib/hotel-billing-settings";
import { hotels, persistCustomHotel } from "@/lib/hotel-store";

export type SeasonalRateRule = {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD (inclusive)
  percent: number;   // -50 to +200
};

export type HotelPricingSettings = {
  weekendPercent: number;
  seasonalRates: SeasonalRateRule[];
};

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function istDateKey(ms: number) {
  const d = new Date(ms + IST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function isWeekendKey(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  // Fri (5), Sat (6) nights are peak hotel weekend nights
  return dow === 5 || dow === 6;
}

function addDays(dateKey: string, delta: number) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function getHotelPricingSettings(slug: string): HotelPricingSettings | null {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const weekendPercent =
    typeof found.weekendPercent === "number" && Number.isFinite(found.weekendPercent)
      ? Math.max(-50, Math.min(200, Math.round(found.weekendPercent)))
      : 0;
  const seasonalRates = Array.isArray(found.seasonalRates)
    ? found.seasonalRates.filter(
        (r) =>
          r &&
          typeof r.name === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(r.startDate) &&
          /^\d{4}-\d{2}-\d{2}$/.test(r.endDate),
      )
    : [];
  return { weekendPercent, seasonalRates };
}

export function updateHotelPricingSettings(slug: string, input: { weekendPercent?: unknown; seasonalRates?: unknown }) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  if (input.weekendPercent !== undefined) {
    const pct = Math.round(Number(input.weekendPercent));
    if (!Number.isFinite(pct) || pct < -50 || pct > 200) return null;
    found.weekendPercent = pct;
  }
  if (input.seasonalRates !== undefined) {
    if (!Array.isArray(input.seasonalRates) || input.seasonalRates.length > 20) return null;
    const clean: SeasonalRateRule[] = [];
    for (const raw of input.seasonalRates) {
      if (!raw || typeof raw !== "object") return null;
      const r = raw as Record<string, unknown>;
      const name = String(r.name || "").trim().slice(0, 50);
      const startDate = String(r.startDate || "").trim();
      const endDate = String(r.endDate || "").trim();
      const percent = Math.round(Number(r.percent));
      if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return null;
      if (endDate < startDate || !Number.isFinite(percent) || percent < -50 || percent > 200) return null;
      clean.push({
        id: typeof r.id === "string" && r.id.trim() ? r.id.trim().slice(0, 32) : `sr_${Date.now().toString(36)}_${clean.length}`,
        name,
        startDate,
        endDate,
        percent,
      });
    }
    found.seasonalRates = clean;
  }
  persistCustomHotel(slug);
  return getHotelPricingSettings(slug);
}

export function calculateDynamicRoomCharge(
  slug: string,
  roomType: string | null | undefined,
  checkInAt: string,
  nights: number,
  manualRate?: number,
) {
  const baseRate = manualRate && manualRate > 0 ? Math.round(manualRate) : hotelRateForType(slug, roomType);
  if (manualRate && manualRate > 0) {
    return {
      nightlyRate: baseRate,
      roomCharge: Math.round(baseRate * nights),
      labelSuffix: "",
    };
  }
  const pricing = getHotelPricingSettings(slug);
  if (!pricing || (pricing.weekendPercent === 0 && pricing.seasonalRates.length === 0)) {
    return {
      nightlyRate: baseRate,
      roomCharge: Math.round(baseRate * nights),
      labelSuffix: "",
    };
  }
  const startMs = Date.parse(checkInAt);
  const startKey = Number.isFinite(startMs) ? istDateKey(startMs) : istDateKey(Date.now());
  let total = 0;
  let adjustedNights = 0;
  for (let i = 0; i < nights; i += 1) {
    const dayKey = addDays(startKey, i);
    const seasonal = pricing.seasonalRates.find((r) => dayKey >= r.startDate && dayKey <= r.endDate);
    if (seasonal) {
      total += Math.round(baseRate * (1 + seasonal.percent / 100));
      if (seasonal.percent !== 0) adjustedNights += 1;
    } else if (isWeekendKey(dayKey) && pricing.weekendPercent !== 0) {
      total += Math.round(baseRate * (1 + pricing.weekendPercent / 100));
      adjustedNights += 1;
    } else {
      total += baseRate;
    }
  }
  const effectiveAvg = Math.round(total / Math.max(1, nights));
  return {
    nightlyRate: effectiveAvg,
    roomCharge: Math.round(total),
    labelSuffix: adjustedNights > 0 ? " (dynamic rate)" : "",
  };
}
