export type SeasonalRateRuleLike = {
  name: string;
  startDate: string;
  endDate: string;
  percent: number;
};

function isWeekendKey(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 5 || dow === 6;
}

function addDays(dateKey: string, delta: number) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function calculateNightlyStayPreview(input: {
  baseRate: number;
  checkIn: string;
  checkOut: string;
  weekendPercent: number;
  seasonalRates: SeasonalRateRuleLike[];
  gstPercent: number;
}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(input.checkOut)) {
    return null;
  }
  if (input.checkOut <= input.checkIn) return null;
  const [y1, m1, d1] = input.checkIn.split("-").map(Number);
  const [y2, m2, d2] = input.checkOut.split("-").map(Number);
  const nights = Math.min(60, Math.max(1, Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)));
  let subtotal = 0;
  let seasonalNights = 0;
  let weekendNights = 0;
  for (let i = 0; i < nights; i += 1) {
    const dayKey = addDays(input.checkIn, i);
    const seasonal = input.seasonalRates.find((r) => dayKey >= r.startDate && dayKey <= r.endDate);
    if (seasonal) {
      subtotal += Math.round(input.baseRate * (1 + seasonal.percent / 100));
      if (seasonal.percent !== 0) seasonalNights += 1;
    } else if (isWeekendKey(dayKey) && input.weekendPercent !== 0) {
      subtotal += Math.round(input.baseRate * (1 + input.weekendPercent / 100));
      weekendNights += 1;
    } else {
      subtotal += Math.round(input.baseRate);
    }
  }
  const gst = Math.round((subtotal * Math.max(0, Math.min(28, input.gstPercent))) / 100);
  const grandTotal = subtotal + gst;
  return {
    nights,
    avgRate: Math.round(subtotal / nights),
    subtotal,
    gst,
    grandTotal,
    dynamic: seasonalNights > 0 || weekendNights > 0,
    seasonalNights,
    weekendNights,
  };
}
