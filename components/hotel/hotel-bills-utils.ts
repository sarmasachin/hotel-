import type { BillHistoryLine, BillHistoryRecord, BillSplitEntry } from "@/lib/hotel-bill-history";
import type { OpenBillRecord } from "@/lib/hotel-bills-open";

export type BillScope = "all" | "open" | "today" | "archived";
export type BillPayFilter = "all" | "cash" | "upi" | "card" | "split";
export type BillDatePreset = "all" | "today" | "7d" | "month" | "last_month" | "custom";
export type BillSort = "newest" | "oldest" | "amount_desc" | "amount_asc" | "room";
export type BillViewMode = "cards" | "table";

export type UnifiedBill = {
  uid: string;
  kind: "open" | "archived";
  billId: string | null;
  roomToken: string;
  roomLabel: string;
  roomType: string;
  stayId: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  checkInAt: string;
  checkOutAt: string;
  nights: number;
  roomCharge: number;
  roomServiceTotal: number;
  extrasTotal: number;
  subtotal: number;
  discount: number;
  discountReason: string;
  taxableSubtotal: number;
  taxPercent: number;
  tax: number;
  grandTotal: number;
  advance: number;
  remaining: number;
  settled: boolean;
  settledAt: string | null;
  settledToday: boolean;
  settledMethod: string;
  paymentKey: Exclude<BillPayFilter, "all"> | "open";
  splitPayments: BillSplitEntry[];
  lines: BillHistoryLine[];
  sortTs: number;
  rawArchived?: BillHistoryRecord;
};

export type BillMixBucket = {
  key: Exclude<BillPayFilter, "all">;
  label: string;
  amount: number;
  count: number;
  percent: number;
};

export type BillKpis = {
  openCount: number;
  openDue: number;
  todayCount: number;
  todayCollected: number;
  archivedCount: number;
  archivedRevenue: number;
  avgBill: number;
  taxTotal: number;
  discountTotal: number;
  mix: BillMixBucket[];
};

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function formatBillInr(amount: number) {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString("en-IN")}`;
}

export function istDateKey(ms = Date.now()) {
  const d = new Date(ms + IST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function shiftDateKey(key: string, days: number) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function resolveBillDatePreset(preset: BillDatePreset, now = Date.now()): { from: string; to: string } {
  const today = istDateKey(now);
  if (preset === "today") return { from: today, to: today };
  if (preset === "7d") return { from: shiftDateKey(today, -6), to: today };
  if (preset === "month") return { from: `${today.slice(0, 7)}-01`, to: today };
  if (preset === "last_month") {
    const [y, m] = today.split("-").map(Number);
    const firstThis = new Date(Date.UTC(y, m - 1, 1));
    const lastPrev = new Date(firstThis.getTime() - 24 * 60 * 60 * 1000);
    const py = lastPrev.getUTCFullYear();
    const pm = String(lastPrev.getUTCMonth() + 1).padStart(2, "0");
    const pd = String(lastPrev.getUTCDate()).padStart(2, "0");
    return { from: `${py}-${pm}-01`, to: `${py}-${pm}-${pd}` };
  }
  return { from: "", to: "" };
}

export function isIsoTodayIst(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return false;
  return istDateKey(ms) === istDateKey(now);
}

export function formatBillDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(ms));
}

export function formatBillShortDate(iso: string | null | undefined) {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(ms));
}

export function resolvePaymentKey(
  settledMethod: string | null | undefined,
  splitPayments: BillSplitEntry[] | undefined,
): Exclude<BillPayFilter, "all"> {
  if (Array.isArray(splitPayments) && splitPayments.length > 1) return "split";
  const raw = String(settledMethod || "").trim().toLowerCase();
  if (raw === "split" || raw.includes("+")) return "split";
  if (raw.includes("upi")) return "upi";
  if (raw.includes("card")) return "card";
  return "cash";
}

export function formatMethodText(bill: Pick<UnifiedBill, "settled" | "settledMethod" | "splitPayments">) {
  if (!bill.settled) return "Open";
  if (Array.isArray(bill.splitPayments) && bill.splitPayments.length > 0) {
    return bill.splitPayments.map((p) => `${p.method.toUpperCase()} ${formatBillInr(p.amount)}`).join(" + ");
  }
  return (bill.settledMethod || "paid").toUpperCase();
}

export function normalizeOpenBill(raw: OpenBillRecord): UnifiedBill {
  const ts = Date.parse(raw.checkInAt || "") || Date.now();
  return {
    uid: `open:${raw.roomToken}`,
    kind: "open",
    billId: raw.billId,
    roomToken: raw.roomToken,
    roomLabel: raw.roomLabel,
    roomType: raw.roomType || "Standard",
    stayId: raw.stayId,
    guestName: raw.guestName || "Guest",
    guestPhone: raw.guestPhone || "",
    guestEmail: raw.guestEmail || "",
    checkInAt: raw.checkInAt,
    checkOutAt: raw.checkOutAt,
    nights: raw.nights || 1,
    roomCharge: raw.roomCharge || 0,
    roomServiceTotal: raw.roomServiceTotal || 0,
    extrasTotal: raw.extrasTotal || 0,
    subtotal: raw.subtotal || 0,
    discount: raw.discount || 0,
    discountReason: raw.discountReason || "",
    taxableSubtotal: raw.taxableSubtotal || 0,
    taxPercent: raw.taxPercent || 0,
    tax: raw.tax || 0,
    grandTotal: raw.grandTotal || 0,
    advance: raw.advance || 0,
    remaining: Math.max(0, raw.remaining || 0),
    settled: false,
    settledAt: null,
    settledToday: false,
    settledMethod: "open",
    paymentKey: "open",
    splitPayments: raw.splitPayments || [],
    lines: raw.lines || [],
    sortTs: ts,
  };
}

export function normalizeArchivedBill(raw: BillHistoryRecord, now = Date.now()): UnifiedBill {
  const ts = Date.parse(raw.settledAt || raw.checkOutAt || "") || 0;
  return {
    uid: `arch:${raw.billId}`,
    kind: "archived",
    billId: raw.billId,
    roomToken: raw.roomToken,
    roomLabel: raw.roomLabel,
    roomType: raw.roomType || "Standard",
    stayId: raw.stayId,
    guestName: raw.guestName || "Guest",
    guestPhone: raw.guestPhone || "",
    guestEmail: raw.guestEmail || "",
    checkInAt: raw.checkInAt,
    checkOutAt: raw.checkOutAt,
    nights: raw.nights || 1,
    roomCharge: raw.roomCharge || 0,
    roomServiceTotal: raw.roomServiceTotal || 0,
    extrasTotal: raw.extrasTotal || 0,
    subtotal: raw.subtotal || 0,
    discount: raw.discount || 0,
    discountReason: raw.discountReason || "",
    taxableSubtotal: raw.taxableSubtotal || 0,
    taxPercent: raw.taxPercent || 0,
    tax: raw.tax || 0,
    grandTotal: raw.grandTotal || 0,
    advance: raw.advance || 0,
    remaining: 0,
    settled: true,
    settledAt: raw.settledAt,
    settledToday: isIsoTodayIst(raw.settledAt, now),
    settledMethod: raw.settledMethod || "paid",
    paymentKey: resolvePaymentKey(raw.settledMethod, raw.splitPayments),
    splitPayments: raw.splitPayments || [],
    lines: raw.lines || [],
    sortTs: ts,
    rawArchived: raw,
  };
}

export function computeBillKpis(openBills: UnifiedBill[], archivedBills: UnifiedBill[]): BillKpis {
  const openDue = openBills.reduce((s, b) => s + b.remaining, 0);
  const todayBills = archivedBills.filter((b) => b.settledToday);
  const todayCollected = todayBills.reduce((s, b) => s + b.grandTotal, 0);
  const archivedRevenue = archivedBills.reduce((s, b) => s + b.grandTotal, 0);
  const taxTotal = archivedBills.reduce((s, b) => s + b.tax, 0);
  const discountTotal = archivedBills.reduce((s, b) => s + b.discount, 0);

  const buckets: Record<Exclude<BillPayFilter, "all">, { amount: number; count: number }> = {
    upi: { amount: 0, count: 0 },
    cash: { amount: 0, count: 0 },
    card: { amount: 0, count: 0 },
    split: { amount: 0, count: 0 },
  };
  for (const bill of archivedBills) {
    if (bill.paymentKey === "split") {
      buckets.split.amount += bill.grandTotal;
      buckets.split.count += 1;
    } else if (bill.paymentKey !== "open") {
      buckets[bill.paymentKey].amount += bill.grandTotal;
      buckets[bill.paymentKey].count += 1;
    }
  }
  const denom = Math.max(1, archivedRevenue);
  const mix: BillMixBucket[] = [
    { key: "upi", label: "UPI", amount: buckets.upi.amount, count: buckets.upi.count, percent: archivedRevenue > 0 ? Math.round((buckets.upi.amount / denom) * 100) : 0 },
    { key: "cash", label: "Cash", amount: buckets.cash.amount, count: buckets.cash.count, percent: archivedRevenue > 0 ? Math.round((buckets.cash.amount / denom) * 100) : 0 },
    { key: "card", label: "Card", amount: buckets.card.amount, count: buckets.card.count, percent: archivedRevenue > 0 ? Math.round((buckets.card.amount / denom) * 100) : 0 },
    { key: "split", label: "Split", amount: buckets.split.amount, count: buckets.split.count, percent: archivedRevenue > 0 ? Math.round((buckets.split.amount / denom) * 100) : 0 },
  ];

  return {
    openCount: openBills.length,
    openDue,
    todayCount: todayBills.length,
    todayCollected,
    archivedCount: archivedBills.length,
    archivedRevenue,
    avgBill: archivedBills.length > 0 ? Math.round(archivedRevenue / archivedBills.length) : 0,
    taxTotal,
    discountTotal,
    mix,
  };
}

export function filterAndSortBills(
  openBills: UnifiedBill[],
  archivedBills: UnifiedBill[],
  opts: { scope: BillScope; payFilter: BillPayFilter; query: string; sort: BillSort },
) {
  const q = opts.query.trim().toLowerCase();
  let pool: UnifiedBill[] = [];
  if (opts.scope === "open") pool = [...openBills];
  else if (opts.scope === "today") pool = archivedBills.filter((b) => b.settledToday);
  else if (opts.scope === "archived") pool = [...archivedBills];
  else pool = [...openBills, ...archivedBills];

  if (opts.payFilter !== "all") {
    pool = pool.filter((b) => b.paymentKey === opts.payFilter);
  }
  if (q) {
    pool = pool.filter((b) =>
      [b.billId || "", b.roomLabel, b.roomType, b.guestName, b.guestPhone, b.guestEmail, b.settledMethod]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }

  pool.sort((a, b) => {
    if (opts.scope === "all" && opts.sort === "newest" && a.kind !== b.kind) {
      return a.kind === "open" ? -1 : 1;
    }
    if (opts.sort === "amount_desc") {
      return (b.kind === "open" ? b.remaining : b.grandTotal) - (a.kind === "open" ? a.remaining : a.grandTotal);
    }
    if (opts.sort === "amount_asc") {
      return (a.kind === "open" ? a.remaining : a.grandTotal) - (b.kind === "open" ? b.remaining : b.grandTotal);
    }
    if (opts.sort === "oldest") return a.sortTs - b.sortTs;
    if (opts.sort === "room") return a.roomLabel.localeCompare(b.roomLabel, undefined, { numeric: true });
    return b.sortTs - a.sortTs;
  });

  return pool;
}

export function billPaidPercent(bill: UnifiedBill) {
  if (bill.settled) return 100;
  if (bill.grandTotal <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((bill.advance / bill.grandTotal) * 100)));
}
