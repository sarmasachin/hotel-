import type { KitchenStatus, PayChoice } from "@/lib/cart-storage";
import { readTickets, writeTickets } from "@/lib/local-store";
import { sharedRevision } from "@/lib/shared-store";
import { earnPointsForPaid } from "@/lib/restaurant-loyalty";

export type KitchenTicket = {
  id: string;
  slug: string;
  table: string | null;
  tableLabel: string;
  /** Hotel room-service folio link */
  stayId?: string | null;
  roomToken?: string | null;
  pay: PayChoice;
  claim: boolean;
  /** Only reception/owner can set true. Guest never marks paid. */
  paid: boolean;
  paidAt: number | null;
  paidBy: string | null;
  paidMethod?: PaidMethod | null;
  gatewayOrderId?: string | null;
  gatewayPaymentId?: string | null;
  name: string;
  phone: string;
  email: string;
  note: string;
  lines: {
    id: string;
    name: string;
    qty: number;
    price: number;
    modifiers?: { id: string; name: string; price: number }[];
  }[];
  total: number;
  placedAt: number;
  kitchen: KitchenStatus;
  updatedAt: number;
  cancelled?: boolean;
  billId?: string | null;
  subtotal?: number;
  taxPercent?: number;
  taxAmount?: number;
  discount?: number;
  refunded?: boolean;
  refundedAt?: number | null;
  channel?: "dinein" | "takeaway" | "delivery";
  address?: string;
  couponCode?: string;
  loyaltyRedeemed?: number;
  loyaltyEarned?: number;
  stockLines?: { id: string; qty: number }[];
};

export type ReceptionAction = "mark_paid" | "reject_claim" | "settle_table" | "discount" | "refund";
export type PaidMethod = "cash" | "upi" | "card" | "online";

export function isPaidMethod(value: string): value is PaidMethod {
  return value === "cash" || value === "upi" || value === "card" || value === "online";
}

const STEPS: KitchenStatus[] = ["received", "preparing", "ready", "served"];

const globalStore = globalThis as typeof globalThis & {
  __rqmKitchenOrders?: Map<string, KitchenTicket>;
  __rqmKitchenOrdersRev?: string;
};

function store() {
  const rev = sharedRevision("rqm-state.json");
  if (!globalStore.__rqmKitchenOrders || globalStore.__rqmKitchenOrdersRev !== rev) {
    const loaded = new Map<string, KitchenTicket>();
    for (const ticket of readTickets()) {
      if (!ticket || typeof ticket !== "object") continue;
      const row = ticket as KitchenTicket;
      if (!row.slug || !row.id) continue;
      loaded.set(key(row.slug, row.id), { ...row, cancelled: row.cancelled === true, refunded: row.refunded === true });
    }
    globalStore.__rqmKitchenOrders = loaded;
    globalStore.__rqmKitchenOrdersRev = rev;
  }
  return globalStore.__rqmKitchenOrders;
}

function persist() {
  writeTickets([...store().values()]);
  globalStore.__rqmKitchenOrdersRev = sharedRevision("rqm-state.json");
}

function key(slug: string, id: string) {
  return `${slug}:${id}`;
}

export function isKitchenStatus(value: string): value is KitchenStatus {
  return STEPS.includes(value as KitchenStatus);
}

export function isReceptionAction(value: string): value is ReceptionAction {
  return value === "mark_paid" || value === "reject_claim" || value === "settle_table" || value === "discount" || value === "refund";
}

export function createOrderId(slug: string) {
  const prefix = slug.slice(0, 2).toUpperCase() || "OR";
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
    if (!store().has(key(slug, id))) return id;
  }
  return `${prefix}${Date.now().toString().slice(-6)}`;
}

export function addKitchenTicket(ticket: KitchenTicket) {
  store().set(key(ticket.slug, ticket.id), {
    ...ticket,
    paid: ticket.paid === true,
    paidAt: ticket.paidAt ?? null,
    paidBy: ticket.paidBy ?? null,
    paidMethod: ticket.paidMethod && isPaidMethod(ticket.paidMethod) ? ticket.paidMethod : null,
    claim: ticket.claim === true,
    cancelled: ticket.cancelled === true,
    refunded: ticket.refunded === true,
  });
  persist();
  return getKitchenTicket(ticket.slug, ticket.id)!;
}

export function getKitchenTicket(slug: string, id: string) {
  return store().get(key(slug, id)) ?? null;
}

export function listKitchenTickets(slug: string) {
  return [...store().values()]
    .filter((ticket) => ticket.slug === slug)
    .sort((a, b) => b.placedAt - a.placedAt);
}

export function updateKitchenStatus(slug: string, id: string, kitchen: KitchenStatus) {
  const current = store().get(key(slug, id));
  if (!current) return null;
  const next: KitchenTicket = {
    ...current,
    kitchen,
    updatedAt: Date.now(),
  };
  if (current.cancelled) return current;
  store().set(key(slug, id), next);
  persist();
  return next;
}

export function cancelKitchenTicket(slug: string, id: string) {
  const current = store().get(key(slug, id));
  if (!current) return null;
  if (current.cancelled) return current;
  if (current.paid || current.refunded || current.kitchen === "served") return current;
  const next: KitchenTicket = {
    ...current,
    cancelled: true,
    claim: false,
    updatedAt: Date.now(),
  };
  store().set(key(slug, id), next);
  persist();
  return next;
}

export function updateKitchenClaim(slug: string, id: string, claim: boolean) {
  const current = store().get(key(slug, id));
  if (!current) return null;
  if (current.paid || current.cancelled) return current;
  const next: KitchenTicket = {
    ...current,
    claim,
    updatedAt: Date.now(),
  };
  store().set(key(slug, id), next);
  persist();
  return next;
}

export function markTicketPaid(slug: string, id: string, staffEmail: string, paidMethod?: PaidMethod | null) {
  const current = store().get(key(slug, id));
  if (!current) return null;
  if (current.cancelled) return current;
  if (current.paid) return current;
  const next: KitchenTicket = {
    ...current,
    paid: true,
    claim: current.pay === "now" ? true : current.claim,
    paidAt: Date.now(),
    paidBy: staffEmail,
    paidMethod: paidMethod && isPaidMethod(paidMethod) ? paidMethod : current.paidMethod ?? null,
    updatedAt: Date.now(),
  };
  store().set(key(slug, id), next);
  persist();
  const earned = earnPointsForPaid(next);
  if (earned > 0 && next.loyaltyEarned !== earned) {
    const withPoints = { ...next, loyaltyEarned: earned };
    store().set(key(slug, id), withPoints);
    persist();
    return withPoints;
  }
  return next;
}

export function rejectTicketClaim(slug: string, id: string) {
  const current = store().get(key(slug, id));
  if (!current) return null;
  if (current.paid || current.cancelled) return current;
  const next: KitchenTicket = {
    ...current,
    claim: false,
    updatedAt: Date.now(),
  };
  store().set(key(slug, id), next);
  persist();
  return next;
}

export function publicTicketView(ticket: KitchenTicket) {
  const channel = ticket.channel === "takeaway" || ticket.channel === "delivery" ? ticket.channel : "dinein";
  const orderSource: "room" | "dinein" | "takeaway" | "delivery" =
    ticket.roomToken || ticket.stayId ? "room" : channel;
  return {
    id: ticket.id,
    slug: ticket.slug,
    tableLabel: ticket.tableLabel,
    table: ticket.table,
    pay: ticket.pay,
    claim: ticket.claim,
    paid: ticket.paid,
    paidAt: ticket.paidAt,
    paidMethod: ticket.paidMethod && isPaidMethod(ticket.paidMethod) ? ticket.paidMethod : null,
    kitchen: ticket.kitchen,
    cancelled: ticket.cancelled === true,
    placedAt: ticket.placedAt,
    updatedAt: ticket.updatedAt,
    lines: ticket.lines,
    total: ticket.total,
    name: ticket.name,
    phone: ticket.phone,
    note: ticket.note,
    billId: ticket.billId || null,
    subtotal: ticket.subtotal ?? ticket.total,
    taxPercent: ticket.taxPercent || 0,
    taxAmount: ticket.taxAmount || 0,
    discount: ticket.discount || 0,
    refunded: ticket.refunded === true,
    channel,
    orderSource,
    address: ticket.address || "",
    couponCode: ticket.couponCode || "",
    loyaltyRedeemed: ticket.loyaltyRedeemed || 0,
    loyaltyEarned: ticket.loyaltyEarned || 0,
  };
}

export function replaceKitchenTicket(ticket: KitchenTicket) {
  store().set(key(ticket.slug, ticket.id), ticket);
  persist();
  return ticket;
}
