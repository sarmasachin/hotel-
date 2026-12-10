import type { KitchenStatus, PayChoice } from "@/lib/cart-storage";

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
  name: string;
  phone: string;
  email: string;
  note: string;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  placedAt: number;
  kitchen: KitchenStatus;
  updatedAt: number;
};

export type ReceptionAction = "mark_paid" | "reject_claim";

const STEPS: KitchenStatus[] = ["received", "preparing", "ready", "served"];

const globalStore = globalThis as typeof globalThis & {
  __rqmKitchenOrders?: Map<string, KitchenTicket>;
};

function store() {
  if (!globalStore.__rqmKitchenOrders) globalStore.__rqmKitchenOrders = new Map();
  return globalStore.__rqmKitchenOrders;
}

function key(slug: string, id: string) {
  return `${slug}:${id}`;
}

export function isKitchenStatus(value: string): value is KitchenStatus {
  return STEPS.includes(value as KitchenStatus);
}

export function isReceptionAction(value: string): value is ReceptionAction {
  return value === "mark_paid" || value === "reject_claim";
}

export function createOrderId(slug: string) {
  const prefix = slug.slice(0, 2).toUpperCase() || "OR";
  return `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
}

export function addKitchenTicket(ticket: KitchenTicket) {
  store().set(key(ticket.slug, ticket.id), {
    ...ticket,
    paid: ticket.paid === true,
    paidAt: ticket.paidAt ?? null,
    paidBy: ticket.paidBy ?? null,
    claim: ticket.claim === true,
  });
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
  store().set(key(slug, id), next);
  return next;
}

export function updateKitchenClaim(slug: string, id: string, claim: boolean) {
  const current = store().get(key(slug, id));
  if (!current) return null;
  if (current.paid) return current;
  const next: KitchenTicket = {
    ...current,
    claim,
    updatedAt: Date.now(),
  };
  store().set(key(slug, id), next);
  return next;
}

export function markTicketPaid(slug: string, id: string, staffEmail: string) {
  const current = store().get(key(slug, id));
  if (!current) return null;
  if (current.paid) return current;
  const next: KitchenTicket = {
    ...current,
    paid: true,
    claim: current.pay === "now" ? true : current.claim,
    paidAt: Date.now(),
    paidBy: staffEmail,
    updatedAt: Date.now(),
  };
  store().set(key(slug, id), next);
  return next;
}

export function rejectTicketClaim(slug: string, id: string) {
  const current = store().get(key(slug, id));
  if (!current) return null;
  if (current.paid) return current;
  const next: KitchenTicket = {
    ...current,
    claim: false,
    updatedAt: Date.now(),
  };
  store().set(key(slug, id), next);
  return next;
}

export function publicTicketView(ticket: KitchenTicket) {
  return {
    id: ticket.id,
    slug: ticket.slug,
    tableLabel: ticket.tableLabel,
    table: ticket.table,
    pay: ticket.pay,
    claim: ticket.claim,
    paid: ticket.paid,
    paidAt: ticket.paidAt,
    kitchen: ticket.kitchen,
    placedAt: ticket.placedAt,
    updatedAt: ticket.updatedAt,
    lines: ticket.lines,
    total: ticket.total,
    name: ticket.name,
    phone: ticket.phone,
    note: ticket.note,
  };
}
