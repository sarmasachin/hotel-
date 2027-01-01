import { formatRupee } from "@/lib/format-rupee";
import type { ExecutiveDayPoint, HotelExecutiveData } from "@/lib/hotel-executive-types";
import { printHotelHtml } from "@/lib/hotel-print";

export type AnalyticsInsights = {
  avgDailyRev: number;
  avgBillValue: number;
  roomSharePct: number;
  rsSharePct: number;
  discountRatePct: number;
  bestDay: ExecutiveDayPoint | null;
  totalOrders: number;
  headlineTip: string;
};

export function computeAnalyticsInsights(data: HotelExecutiveData): AnalyticsInsights {
  const days = Math.max(1, data.periodDays || 1);
  const avgDailyRev = Math.round((data.totalRevenue || 0) / days);
  const avgBillValue = data.billsCount > 0 ? Math.round((data.totalRevenue || 0) / data.billsCount) : 0;

  const core = (data.roomRevenue || 0) + (data.roomServiceRevenue || 0);
  const roomSharePct = core > 0 ? Math.round(((data.roomRevenue || 0) / core) * 100) : 0;
  const rsSharePct = core > 0 ? Math.max(0, 100 - roomSharePct) : 0;

  const grossBeforeDisc = (data.totalRevenue || 0) + (data.discountTotal || 0);
  const discountRatePct = grossBeforeDisc > 0 ? Math.round(((data.discountTotal || 0) / grossBeforeDisc) * 100) : 0;

  const bestDay = (data.dailyTrend || []).reduce<ExecutiveDayPoint | null>((best, pt) => {
    if (!best || pt.totalRevenue > best.totalRevenue) return pt;
    return best;
  }, null);
  const totalOrders = (data.dailyTrend || []).reduce((sum, pt) => sum + (pt.orders || 0), 0);

  let headlineTip = "Settle stays to unlock live ADR, RevPAR, and revenue trend insights.";
  if (data.billsCount > 0) {
    if (rsSharePct < 15 && data.roomRevenue > 0) {
      headlineTip = "Room service is under 15% of revenue — highlight combos on the room QR to lift per-stay spend.";
    } else if (data.repeatGuestPercent >= 25) {
      headlineTip = `Strong loyalty (${data.repeatGuestPercent}% repeat) — message VIP guests on WhatsApp with direct-booking perks.`;
    } else if (data.peakLabel && data.peakOrders > 0) {
      headlineTip = `Kitchen peaks around ${data.peakLabel} (${data.peakOrders} orders) — pre-prep top sellers before rush.`;
    } else {
      headlineTip = `Averaging ${formatRupee(avgBillValue)} per settled bill across ${data.nightsSold} night(s) sold.`;
    }
  }

  return {
    avgDailyRev,
    avgBillValue,
    roomSharePct,
    rsSharePct,
    discountRatePct,
    bestDay: bestDay && bestDay.totalRevenue > 0 ? bestDay : null,
    totalOrders,
    headlineTip,
  };
}

function csvCell(v: string | number) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportAnalyticsCsv(data: HotelExecutiveData, slug: string) {
  const rows: (string | number)[][] = [
    ["Metric", "Value"],
    ["Range", `${data.from} to ${data.to} (${data.periodDays} days)`],
    ["Total Revenue (INR)", data.totalRevenue],
    ["Room Revenue (INR)", data.roomRevenue],
    ["Room Service Revenue (INR)", data.roomServiceRevenue],
    ["GST Collected (INR)", data.gstCollected],
    ["Discounts Given (INR)", data.discountTotal],
    ["Settled Bills", data.billsCount],
    ["Nights Sold", data.nightsSold],
    ["ADR (INR)", data.adr],
    ["RevPAR (INR)", data.revpar],
    ["Repeat Guest %", data.repeatGuestPercent],
    ["UPI Collected (INR)", data.payments.upi],
    ["Cash Collected (INR)", data.payments.cash],
    ["Card Collected (INR)", data.payments.card],
    [],
    ["Date", "Room Revenue", "Room Service Revenue", "Total Revenue", "Orders"],
    ...(data.dailyTrend || []).map((pt) => [pt.date, pt.roomRevenue, pt.roomServiceRevenue, pt.totalRevenue, pt.orders]),
  ];
  const csv = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug || "hotel"}-analytics-${data.from}-to-${data.to}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function esc(v: string) {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function printAnalyticsSummary(data: HotelExecutiveData, title: string) {
  const trendRows = (data.dailyTrend || [])
    .map(
      (pt) => `<tr><td>${esc(pt.date)}</td><td>${formatRupee(pt.roomRevenue)}</td><td>${formatRupee(pt.roomServiceRevenue)}</td><td><b>${formatRupee(pt.totalRevenue)}</b></td><td>${pt.orders}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)} Analytics</title><style>body{font-family:system-ui,sans-serif;padding:28px;color:#0f172a}h1{margin:0 0 4px}p.sub{margin:0 0 18px;color:#64748b;font-size:13px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:20px}.box{border:1px solid #e2e8f0;border-radius:10px;padding:12px}.lbl{font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700}.val{font-size:18px;font-weight:700;margin-top:4px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #e2e8f0;padding:8px;text-align:left}th{background:#f8fafc;text-transform:uppercase;font-size:10px;color:#475569}</style></head><body><h1>${esc(title)} — Executive Analytics</h1><p class="sub">${esc(data.from)} to ${esc(data.to)} (${data.periodDays} days · IST)</p><div class="grid"><div class="box"><div class="lbl">Total Revenue</div><div class="val">${formatRupee(data.totalRevenue)}</div></div><div class="box"><div class="lbl">ADR</div><div class="val">${formatRupee(data.adr)}</div></div><div class="box"><div class="lbl">RevPAR</div><div class="val">${formatRupee(data.revpar)}</div></div><div class="box"><div class="lbl">GST Collected</div><div class="val">${formatRupee(data.gstCollected)}</div></div></div><table><thead><tr><th>Date</th><th>Room Revenue</th><th>Room Service</th><th>Total</th><th>Orders</th></tr></thead><tbody>${trendRows}</tbody></table></body></html>`;
  return printHotelHtml(html);
}

export function formatAnaSyncTime(ms: number) {
  if (!ms) return "";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(ms));
}
