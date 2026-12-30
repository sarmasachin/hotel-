import {
  getKitchenTicket,
  listKitchenTickets,
  markTicketPaid,
  replaceKitchenTicket,
  type KitchenTicket,
} from "@/lib/kitchen-orders";
import { isOpenBillTicket, priceOrder } from "@/lib/restaurant-bill";
import { reverseLoyaltyOnRefund } from "@/lib/restaurant-loyalty";
import { restoreStock } from "@/lib/restaurant-inventory";
import { openSplitForOrder } from "@/lib/restaurant-split";
import { closeSettledMerges, mergedTableIds } from "@/lib/restaurant-merge";

function restaurantTicket(slug: string, id: string) {
  const ticket = getKitchenTicket(slug, id);
  if (!ticket || ticket.stayId || ticket.roomToken) return null;
  return ticket;
}

export function openBillIdForTable(slug: string, table: string | null) {
  if (!table) return null;
  const tables = mergedTableIds(slug, table);
  const open = listKitchenTickets(slug).find(
    (ticket) => ticket.table && tables.includes(ticket.table) && isOpenBillTicket(ticket) && ticket.billId && !openSplitForOrder(slug, ticket.id),
  );
  return open?.billId || null;
}

export function tableBillTickets(slug: string, table: string) {
  const tables = mergedTableIds(slug, table);
  return listKitchenTickets(slug)
    .filter((ticket) => ticket.table && tables.includes(ticket.table) && isOpenBillTicket(ticket))
    .sort((a, b) => a.placedAt - b.placedAt);
}

export function settleTableBill(slug: string, table: string, staffEmail: string) {
  const open = tableBillTickets(slug, table).filter((ticket) => !openSplitForOrder(slug, ticket.id));
  if (open.length === 0) return { ok: false as const, error: "No unpaid bill on this table." };
  const paid: KitchenTicket[] = [];
  for (const ticket of open) {
    const next = markTicketPaid(slug, ticket.id, staffEmail);
    if (next) paid.push(next);
  }
  closeSettledMerges(slug);
  return { ok: true as const, orders: paid };
}

export function applyTicketDiscount(slug: string, id: string, discount: number) {
  const ticket = restaurantTicket(slug, id);
  if (!ticket) return { ok: false as const, error: "Order not found." };
  if (ticket.cancelled) return { ok: false as const, error: "Cancelled orders cannot be discounted." };
  if (ticket.paid) return { ok: false as const, error: "Paid bills cannot be discounted." };
  if (openSplitForOrder(slug, id)) return { ok: false as const, error: "This bill is split. Pay or cancel the split shares." };
  if (!Number.isFinite(discount) || discount < 0) return { ok: false as const, error: "Enter a valid discount." };
  const priced = priceOrder(ticket.lines, ticket.taxPercent || 0, discount);
  if (discount > priced.subtotal) return { ok: false as const, error: "Discount cannot be more than the item total." };
  const next = replaceKitchenTicket({
    ...ticket,
    subtotal: priced.subtotal,
    discount: priced.discount,
    taxPercent: priced.taxPercent,
    taxAmount: priced.taxAmount,
    total: priced.total,
    updatedAt: Date.now(),
  });
  return { ok: true as const, order: next };
}

export function refundTicket(slug: string, id: string, actor = "staff") {
  const ticket = restaurantTicket(slug, id);
  if (!ticket) return { ok: false as const, error: "Order not found." };
  if (!ticket.paid) return { ok: false as const, error: "Only a paid bill can be refunded." };
  if (ticket.refunded) return { ok: true as const, order: ticket };
  reverseLoyaltyOnRefund(ticket);
  if (ticket.stockLines?.length) {
    restoreStock(slug, ticket.stockLines, { kind: "refund", orderId: ticket.id, actor });
  }
  const next = replaceKitchenTicket({
    ...ticket,
    refunded: true,
    refundedAt: Date.now(),
    updatedAt: Date.now(),
  });
  return { ok: true as const, order: next };
}
