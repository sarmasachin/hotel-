import { listHotelBillHistory } from "@/lib/hotel-bill-history";
import { listKitchenTickets } from "@/lib/kitchen-orders";
import { formatHotelRupee } from "@/lib/hotel-room-view";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function toIstDateKey(ms: number) {
  const d = new Date(ms + IST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function addDays(dateKey: string, delta: number) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export type GstReportRange = "7d" | "30d" | "month" | "custom";

export type GstDailyRow = {
  date: string;
  bills: number;
  taxableSubtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  roomServiceOrders: number;
  roomServiceSales: number;
};

export type HotelGstReport = {
  range: GstReportRange;
  from: string;
  to: string;
  billsCount: number;
  grossSubtotal: number;
  discountTotal: number;
  taxableSubtotal: number;
  gstTotal: number;
  grandTotal: number;
  grandTotalLabel: string;
  gstTotalLabel: string;
  taxableSubtotalLabel: string;
  discountTotalLabel: string;
  payments: {
    cash: number;
    upi: number;
    card: number;
  };
  roomServiceOrders: number;
  roomServiceSales: number;
  roomServiceSalesLabel: string;
  days: GstDailyRow[];
};

export function resolveGstDateRange(
  range: string,
  fromRaw?: string | null,
  toRaw?: string | null,
  now = Date.now(),
): { range: GstReportRange; from: string; to: string } {
  const today = toIstDateKey(now);
  const clean = (v?: string | null) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v! : "");
  if (range === "custom") {
    const f = clean(fromRaw) || addDays(today, -6);
    const t = clean(toRaw) || today;
    return f <= t ? { range: "custom", from: f, to: t } : { range: "custom", from: t, to: f };
  }
  if (range === "7d") return { range: "7d", from: addDays(today, -6), to: today };
  if (range === "month") return { range: "month", from: `${today.slice(0, 7)}-01`, to: today };
  return { range: "30d", from: addDays(today, -29), to: today };
}

export function buildHotelGstReport(
  slug: string,
  input: { range?: string; from?: string | null; to?: string | null },
  now = Date.now(),
): HotelGstReport {
  const { range, from, to } = resolveGstDateRange(input.range || "month", input.from, input.to, now);
  const bills = listHotelBillHistory(slug, { from, to, limit: 500 });
  const tickets = listKitchenTickets(slug).filter((t) => {
    if (t.cancelled || t.refunded) return false;
    const day = toIstDateKey(t.placedAt);
    return day >= from && day <= to;
  });

  const dayMap = new Map<string, GstDailyRow>();
  const ensureDay = (date: string) => {
    let row = dayMap.get(date);
    if (!row) {
      row = { date, bills: 0, taxableSubtotal: 0, discount: 0, tax: 0, grandTotal: 0, roomServiceOrders: 0, roomServiceSales: 0 };
      dayMap.set(date, row);
    }
    return row;
  };

  let grossSubtotal = 0;
  let discountTotal = 0;
  let taxableSubtotal = 0;
  let gstTotal = 0;
  let grandTotal = 0;
  const payments = { cash: 0, upi: 0, card: 0 };

  for (const bill of bills) {
    const day = toIstDateKey(Date.parse(bill.settledAt));
    const row = ensureDay(day);
    const disc = Math.max(0, Math.round(bill.discount || 0));
    const taxable = Math.max(0, Math.round(bill.taxableSubtotal ?? bill.subtotal - disc));
    row.bills += 1;
    row.taxableSubtotal += taxable;
    row.discount += disc;
    row.tax += Math.round(bill.tax || 0);
    row.grandTotal += Math.round(bill.grandTotal || 0);

    grossSubtotal += Math.round(bill.subtotal || 0);
    discountTotal += disc;
    taxableSubtotal += taxable;
    gstTotal += Math.round(bill.tax || 0);
    grandTotal += Math.round(bill.grandTotal || 0);

    if (Array.isArray(bill.splitPayments) && bill.splitPayments.length > 0) {
      for (const part of bill.splitPayments) {
        if (part.method === "cash" || part.method === "upi" || part.method === "card") {
          payments[part.method] += Math.round(part.amount || 0);
        }
      }
    } else {
      const m = String(bill.settledMethod || "").toLowerCase();
      const collected = Math.max(0, Math.round((bill.grandTotal || 0) - (bill.advance || 0)));
      if (m === "cash" || m === "upi" || m === "card") payments[m] += collected;
    }
  }

  let roomServiceOrders = 0;
  let roomServiceSales = 0;
  for (const ticket of tickets) {
    const day = toIstDateKey(ticket.placedAt);
    const row = ensureDay(day);
    row.roomServiceOrders += 1;
    row.roomServiceSales += Math.round(ticket.total || 0);
    roomServiceOrders += 1;
    roomServiceSales += Math.round(ticket.total || 0);
  }

  const days = [...dayMap.values()].sort((a, b) => b.date.localeCompare(a.date));

  return {
    range,
    from,
    to,
    billsCount: bills.length,
    grossSubtotal,
    discountTotal,
    taxableSubtotal,
    gstTotal,
    grandTotal,
    grandTotalLabel: formatHotelRupee(grandTotal),
    gstTotalLabel: formatHotelRupee(gstTotal),
    taxableSubtotalLabel: formatHotelRupee(taxableSubtotal),
    discountTotalLabel: formatHotelRupee(discountTotal),
    payments,
    roomServiceOrders,
    roomServiceSales,
    roomServiceSalesLabel: formatHotelRupee(roomServiceSales),
    days,
  };
}

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function hotelGstReportCsv(report: HotelGstReport) {
  const rows: (string | number)[][] = [
    ["Report", "GST & Revenue Summary"],
    ["From", report.from],
    ["To", report.to],
    ["Settled Bills", report.billsCount],
    ["Gross Subtotal", report.grossSubtotal],
    ["Discounts", report.discountTotal],
    ["Taxable Subtotal", report.taxableSubtotal],
    ["GST Collected", report.gstTotal],
    ["Grand Total", report.grandTotal],
    ["Cash Collected", report.payments.cash],
    ["UPI Collected", report.payments.upi],
    ["Card Collected", report.payments.card],
    ["Room Service Orders", report.roomServiceOrders],
    ["Room Service Sales", report.roomServiceSales],
    [],
    ["Date", "Bills", "Taxable Subtotal", "Discount", "GST", "Grand Total", "RS Orders", "RS Sales"],
    ...report.days.map((d) => [
      d.date,
      d.bills,
      d.taxableSubtotal,
      d.discount,
      d.tax,
      d.grandTotal,
      d.roomServiceOrders,
      d.roomServiceSales,
    ]),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}
