import { getKitchenTicket, markTicketPaid, type KitchenTicket, type PaidMethod } from "@/lib/kitchen-orders";
import { isOpenBillTicket, ticketSubtotal } from "@/lib/restaurant-bill";
import { tableBillTickets } from "@/lib/restaurant-bill-ops";
import { mergedTableLabel } from "@/lib/restaurant-merge";
import {
  allocateShareAmounts,
  equalShareAmounts,
  getBillSplit,
  lineKey,
  listOpenBillSplits,
  openSplitForOrder,
  saveBillSplit,
  type BillSplit,
  type SplitMode,
} from "@/lib/restaurant-split";

function restaurantTicket(slug: string, id: string) {
  const ticket = getKitchenTicket(slug, id);
  if (!ticket || ticket.stayId || ticket.roomToken) return null;
  return ticket;
}

function splitTickets(slug: string, table: string | null, orderId: string) {
  if (table) return tableBillTickets(slug, table).filter((ticket) => !openSplitForOrder(slug, ticket.id));
  const ticket = restaurantTicket(slug, orderId);
  if (!ticket || !isOpenBillTicket(ticket)) return [];
  return [ticket];
}

function unitRows(tickets: KitchenTicket[]) {
  return tickets.flatMap((ticket) => {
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
    return units.map((unit, index) => ({ key: unit.key, amount: payable[index] || 0 }));
  });
}

export function createBillSplit(
  slug: string,
  input: { table?: string | null; orderId?: string; parts: number; mode: SplitMode; assignments?: Record<string, number> },
) {
  const parts = Math.round(input.parts);
  if (!Number.isInteger(parts) || parts < 2 || parts > 6) return { ok: false as const, error: "Split between 2 and 6 guests." };
  if (input.mode !== "equal" && input.mode !== "items") return { ok: false as const, error: "Choose equal or item split." };
  const table = typeof input.table === "string" ? input.table.trim() || null : null;
  const orderId = typeof input.orderId === "string" ? input.orderId.trim() : "";
  const tickets = splitTickets(slug, table, orderId);
  if (tickets.length === 0) return { ok: false as const, error: "No unpaid bill to split." };
  if (tickets.some((ticket) => openSplitForOrder(slug, ticket.id))) {
    return { ok: false as const, error: "This bill is already split." };
  }
  const total = tickets.reduce((sum, ticket) => sum + ticket.total, 0);
  if (total <= 0) return { ok: false as const, error: "This bill has nothing to split." };

  const shares = input.mode === "equal" ? equalShares(total, parts) : itemShares(tickets, parts, input.assignments || {});
  if (!shares.ok) return shares;

  const first = tickets[0];
  const split: BillSplit = {
    id: `S${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`,
    slug,
    table,
    tableLabel: table ? mergedTableLabel(slug, table) : `${first?.tableLabel || "Takeaway"} · #${first?.id || orderId}`,
    orderIds: tickets.map((ticket) => ticket.id),
    mode: input.mode,
    total,
    shares: shares.shares,
    createdAt: Date.now(),
    closedAt: null,
  };
  return { ok: true as const, split: saveBillSplit(split) };
}

function equalShares(total: number, parts: number) {
  const amounts = equalShareAmounts(total, parts);
  if (amounts.some((amount) => amount <= 0)) return { ok: false as const, error: "Each guest share must be more than zero." };
  return {
    ok: true as const,
    shares: amounts.map((amount, index) => emptyShare(index, amount, [])),
  };
}

function itemShares(tickets: KitchenTicket[], parts: number, assignments: Record<string, number>) {
  const lines = unitRows(tickets);
  if (lines.length === 0) return { ok: false as const, error: "This bill has no items to split." };
  const shareAmounts = Array.from({ length: parts }, () => 0);
  const shareKeys = Array.from({ length: parts }, () => [] as string[]);
  for (const line of lines) {
    const guest = Number(assignments[line.key]);
    if (!Number.isInteger(guest) || guest < 0 || guest >= parts) {
      return { ok: false as const, error: "Assign every item to a guest." };
    }
    shareAmounts[guest] += line.amount;
    shareKeys[guest].push(line.key);
  }
  if (shareKeys.some((keys) => keys.length === 0) || shareAmounts.some((amount) => amount <= 0)) {
    return { ok: false as const, error: "Each guest needs at least one item." };
  }
  if (shareAmounts.some((amount) => amount <= 0)) return { ok: false as const, error: "Each guest share must be more than zero." };
  return {
    ok: true as const,
    shares: shareAmounts.map((amount, index) => emptyShare(index, amount, shareKeys[index])),
  };
}

function emptyShare(index: number, amount: number, lineKeys: string[]) {
  return {
    id: `G${index + 1}`,
    label: `Guest ${index + 1}`,
    amount,
    lineKeys,
    paid: false,
    paidMethod: null,
    paidAt: null,
    paidBy: null,
  };
}

export function paySplitShare(slug: string, splitId: string, shareId: string, method: PaidMethod, staffEmail: string) {
  const split = getBillSplit(slug, splitId);
  if (!split || split.closedAt) return { ok: false as const, error: "Split bill not found." };
  const share = split.shares.find((entry) => entry.id === shareId);
  if (!share) return { ok: false as const, error: "Share not found." };
  if (share.paid) return { ok: true as const, fresh: false as const, split, orders: paidOrders(slug, split) };
  const next: BillSplit = {
    ...split,
    shares: split.shares.map((entry) =>
      entry.id === shareId
        ? { ...entry, paid: true, paidMethod: method, paidAt: Date.now(), paidBy: staffEmail }
        : entry,
    ),
  };
  if (next.shares.every((entry) => entry.paid)) {
    const methods = new Set(next.shares.map((entry) => entry.paidMethod));
    const paidMethod = methods.size === 1 ? next.shares[0]?.paidMethod || null : null;
    for (const orderId of next.orderIds) markTicketPaid(slug, orderId, staffEmail, paidMethod);
    next.closedAt = Date.now();
  }
  return { ok: true as const, fresh: true as const, split: saveBillSplit(next), orders: paidOrders(slug, next) };
}

export function unpaySplitShare(slug: string, splitId: string, shareId: string) {
  const split = getBillSplit(slug, splitId);
  if (!split || split.closedAt) return { ok: false as const, error: "Split bill not found." };
  const share = split.shares.find((entry) => entry.id === shareId);
  if (!share) return { ok: false as const, error: "Share not found." };
  if (!share.paid) return { ok: true as const, fresh: false as const, split };
  const next: BillSplit = {
    ...split,
    shares: split.shares.map((entry) =>
      entry.id === shareId ? { ...entry, paid: false, paidMethod: null, paidAt: null, paidBy: null } : entry,
    ),
  };
  return { ok: true as const, fresh: true as const, split: saveBillSplit(next) };
}

function paidOrders(slug: string, split: BillSplit) {
  return split.orderIds.map((id) => getKitchenTicket(slug, id)).filter((ticket): ticket is KitchenTicket => Boolean(ticket));
}

export function cancelBillSplit(slug: string, splitId: string) {
  const split = getBillSplit(slug, splitId);
  if (!split || split.closedAt) return { ok: false as const, error: "Split bill not found." };
  if (split.shares.some((share) => share.paid)) {
    return { ok: false as const, error: "A paid share cannot be cancelled. Undo the paid share first." };
  }
  return { ok: true as const, split: saveBillSplit({ ...split, closedAt: Date.now() }) };
}

export function splitLockError(slug: string, orderId: string) {
  return openSplitForOrder(slug, orderId) ? "This bill is split. Pay or cancel the split shares." : null;
}

export function tableHasOpenSplit(slug: string, table: string) {
  return listOpenBillSplits(slug).some((split) => split.table === table);
}
