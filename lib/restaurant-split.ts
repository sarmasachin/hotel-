import { readBillSplits, writeBillSplits } from "@/lib/local-store";
import { sharedRevision } from "@/lib/shared-store";
import { getKitchenTicket, isPaidMethod, type KitchenTicket, type PaidMethod } from "@/lib/kitchen-orders";
import { saleAmount, ticketSubtotal } from "@/lib/restaurant-bill";

export type SplitMode = "equal" | "items";

export type SplitShare = {
  id: string;
  label: string;
  amount: number;
  lineKeys: string[];
  paid: boolean;
  paidMethod: PaidMethod | null;
  paidAt: number | null;
  paidBy: string | null;
};

export type BillSplit = {
  id: string;
  slug: string;
  table: string | null;
  tableLabel: string;
  orderIds: string[];
  mode: SplitMode;
  total: number;
  shares: SplitShare[];
  createdAt: number;
  closedAt: number | null;
};

const globalStore = globalThis as typeof globalThis & {
  __rqmBillSplits?: BillSplit[];
  __rqmBillSplitsRev?: string;
};

function store() {
  const rev = sharedRevision("rqm-state.json");
  if (!globalStore.__rqmBillSplits || globalStore.__rqmBillSplitsRev !== rev) {
    globalStore.__rqmBillSplits = readBillSplits().filter(isBillSplit);
    globalStore.__rqmBillSplitsRev = rev;
  }
  return globalStore.__rqmBillSplits;
}

function persist() {
  writeBillSplits(store());
  globalStore.__rqmBillSplitsRev = sharedRevision("rqm-state.json");
}

function isBillSplit(value: unknown): value is BillSplit {
  if (!value || typeof value !== "object") return false;
  const row = value as BillSplit;
  return Boolean(row.id && row.slug && Array.isArray(row.orderIds) && Array.isArray(row.shares));
}

export function listBillSplits(slug: string) {
  return store()
    .filter((split) => split.slug === slug)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function listOpenBillSplits(slug: string) {
  return listBillSplits(slug).filter((split) => !split.closedAt);
}

export function listDeskBillSplits(slug: string) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const from = start.getTime();
  return listBillSplits(slug).filter(
    (split) =>
      !split.closedAt || (split.closedAt >= from && split.shares.some((share) => share.paid) && splitStillSettled(slug, split)),
  );
}

export function getBillSplit(slug: string, id: string) {
  return store().find((split) => split.slug === slug && split.id === id) || null;
}

export function openSplitForOrder(slug: string, orderId: string) {
  return listOpenBillSplits(slug).find((split) => split.orderIds.includes(orderId)) || null;
}

export function saveBillSplit(split: BillSplit) {
  const rows = store();
  const index = rows.findIndex((row) => row.slug === split.slug && row.id === split.id);
  if (index >= 0) rows[index] = split;
  else rows.unshift(split);
  persist();
  return split;
}

export function lineKey(orderId: string, index: number, unit = 0) {
  return `${orderId}#${index}#${unit}`;
}

export function equalShareAmounts(total: number, parts: number) {
  const safeTotal = Math.max(0, Math.round(total));
  const base = Math.floor(safeTotal / parts);
  let remainder = safeTotal - base * parts;
  return Array.from({ length: parts }, () => {
    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder -= 1;
    return base + extra;
  });
}

export function allocateShareAmounts(shareSubtotals: number[], tableSubtotal: number, tableTotal: number) {
  if (tableSubtotal <= 0) return shareSubtotals.map(() => 0);
  const amounts = shareSubtotals.map((subtotal) => Math.round((tableTotal * subtotal) / tableSubtotal));
  const drift = Math.round(tableTotal) - amounts.reduce((sum, amount) => sum + amount, 0);
  if (amounts.length > 0) amounts[amounts.length - 1] += drift;
  return amounts;
}

export function salesIncludingOpenSplits(slug: string, tickets: KitchenTicket[]) {
  const collected = collectedOpenSplitAmount(
    slug,
    tickets.filter((ticket) => !ticket.paid && ticket.refunded !== true).map((ticket) => ticket.id),
  );
  return tickets.reduce((sum, ticket) => sum + saleAmount(ticket), 0) + collected;
}

function splitPaidAmount(split: BillSplit) {
  return split.shares.filter((share) => share.paid).reduce((sum, share) => sum + share.amount, 0);
}

function splitUnitAmounts(slug: string, split: BillSplit) {
  const amounts = new Map<string, number>();
  for (const id of split.orderIds) {
    const ticket = getKitchenTicket(slug, id);
    if (!ticket || ticket.cancelled === true) continue;
    const units = ticket.lines.flatMap((line, index) =>
      Array.from({ length: Math.max(0, Math.round(line.qty)) }, (_, unit) => ({
        key: lineKey(ticket.id, index, unit),
        raw: Math.max(0, line.price),
      })),
    );
    const rawSubtotal = units.reduce((sum, unit) => sum + unit.raw, 0);
    const payable = allocateShareAmounts(
      units.map((unit) => unit.raw),
      rawSubtotal > 0 ? rawSubtotal : ticketSubtotal(ticket),
      ticket.total,
    );
    units.forEach((unit, index) => amounts.set(unit.key, payable[index] || 0));
  }
  return amounts;
}

function collectedByOrder(slug: string, split: BillSplit) {
  if (split.mode === "items") {
    const unitAmounts = splitUnitAmounts(slug, split);
    const collected = new Map(split.orderIds.map((id) => [id, 0]));
    for (const share of split.shares) {
      if (!share.paid) continue;
      for (const key of share.lineKeys) {
        const orderId = key.split("#")[0] || "";
        if (!collected.has(orderId)) continue;
        collected.set(orderId, (collected.get(orderId) || 0) + (unitAmounts.get(key) || 0));
      }
    }
    return collected;
  }
  const paid = splitPaidAmount(split);
  const weights = split.orderIds.map((id) => {
    const ticket = getKitchenTicket(slug, id);
    return ticket && ticket.cancelled !== true ? Math.max(0, ticket.total) : 0;
  });
  const subtotal = weights.reduce((sum, weight) => sum + weight, 0);
  const amounts = subtotal > 0 ? allocateShareAmounts(weights, subtotal, paid) : weights.map(() => 0);
  return new Map(split.orderIds.map((id, index) => [id, amounts[index] || 0]));
}

export function collectedOpenSplitAmount(slug: string, orderIds: string[]) {
  const wanted = new Set(orderIds);
  return listOpenBillSplits(slug).reduce((sum, split) => {
    if (!split.orderIds.some((id) => wanted.has(id))) return sum;
    const byOrder = collectedByOrder(slug, split);
    return sum + split.orderIds.reduce((part, id) => part + (wanted.has(id) ? byOrder.get(id) || 0 : 0), 0);
  }, 0);
}

function splitStillSettled(slug: string, split: BillSplit) {
  return split.orderIds.some((id) => {
    const ticket = getKitchenTicket(slug, id);
    return Boolean(ticket && ticket.refunded !== true && ticket.cancelled !== true);
  });
}

export function guestBillSplits(slug: string, orderIds: string[]) {
  const wanted = new Set(orderIds);
  const open = listOpenBillSplits(slug).filter((split) => split.orderIds.some((id) => wanted.has(id)));
  if (open.length > 0) return open;
  return listBillSplits(slug).filter(
    (split) =>
      Boolean(split.closedAt) &&
      split.shares.some((share) => share.paid) &&
      split.orderIds.some((id) => wanted.has(id)) &&
      splitStillSettled(slug, split),
  );
}

export function publicSplitView(split: BillSplit) {
  return {
    id: split.id,
    table: split.table,
    tableLabel: split.tableLabel,
    orderIds: split.orderIds,
    mode: split.mode,
    total: split.total,
    closedAt: split.closedAt,
    shares: split.shares.map((share) => ({
      id: share.id,
      label: share.label,
      amount: share.amount,
      lineKeys: share.lineKeys,
      paid: share.paid,
      paidMethod: share.paidMethod && isPaidMethod(share.paidMethod) ? share.paidMethod : null,
    })),
  };
}
