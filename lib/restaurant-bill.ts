import type { KitchenTicket } from "@/lib/kitchen-orders";

export type TicketLine = KitchenTicket["lines"][number];

export function lineAmount(line: TicketLine) {
  return line.price * line.qty;
}

export function ticketSubtotal(ticket: Pick<KitchenTicket, "lines" | "subtotal">) {
  if (typeof ticket.subtotal === "number" && Number.isFinite(ticket.subtotal)) return ticket.subtotal;
  return ticket.lines.reduce((sum, line) => sum + lineAmount(line), 0);
}

/** Payable amount. Old tickets keep their stored total. */
export function ticketPayable(ticket: KitchenTicket) {
  if (ticket.subtotal == null && ticket.taxAmount == null && ticket.discount == null) {
    return ticket.total;
  }
  const discount = Math.max(0, ticket.discount || 0);
  const taxable = Math.max(0, ticketSubtotal(ticket) - discount);
  const tax = typeof ticket.taxAmount === "number" ? ticket.taxAmount : taxOn(taxable, ticket.taxPercent || 0);
  return taxable + tax;
}

export function taxOn(taxable: number, taxPercent: number) {
  return Math.round((taxable * taxPercent) / 100);
}

export function saleAmount(ticket: KitchenTicket) {
  if (!ticket.paid || ticket.cancelled || ticket.refunded) return 0;
  return ticket.total;
}

export function isOpenBillTicket(ticket: KitchenTicket) {
  return !ticket.stayId && !ticket.roomToken && ticket.cancelled !== true && ticket.paid !== true && ticket.refunded !== true;
}

export function createBillId() {
  return `B${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`;
}

export function priceOrder(lines: TicketLine[], taxPercent: number, discount = 0) {
  const subtotal = lines.reduce((sum, line) => sum + lineAmount(line), 0);
  const safeDiscount = Math.min(Math.max(0, Math.round(discount)), subtotal);
  const taxable = subtotal - safeDiscount;
  const taxAmount = taxOn(taxable, taxPercent);
  return { subtotal, discount: safeDiscount, taxPercent, taxAmount, total: taxable + taxAmount };
}
