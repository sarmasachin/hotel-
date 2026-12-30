import {
  readDayCloses,
  readFeedback,
  readRestaurantAudit,
  readServiceRequests,
  writeDayCloses,
  writeFeedback,
  writeRestaurantAudit,
  writeServiceRequests,
} from "@/lib/local-store";
import { listKitchenTickets } from "@/lib/kitchen-orders";
import { saleAmount } from "@/lib/restaurant-bill";
import { collectedOpenSplitAmount } from "@/lib/restaurant-split";

export type ServiceKind = "waiter" | "bill";

export type ServiceRequest = {
  id: string;
  slug: string;
  table: string;
  tableLabel: string;
  kind: ServiceKind;
  status: "open" | "done";
  createdAt: number;
  doneAt: number | null;
  doneBy: string | null;
};

export type GuestFeedback = {
  id: string;
  slug: string;
  orderId: string;
  tableLabel: string;
  rating: number;
  comment: string;
  createdAt: number;
};

export type RestaurantAudit = {
  id: string;
  slug: string;
  actor: string;
  action: string;
  detail: string;
  at: number;
};

export type DayClose = {
  id: string;
  slug: string;
  closedAt: number;
  closedBy: string;
  paidTotal: number;
  payLaterTotal: number;
  payNowTotal: number;
  unpaidTotal: number;
  refundTotal: number;
  discountTotal: number;
  cancelled: number;
  orders: number;
};

function nid(prefix: string) {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`;
}

export function listServiceRequests(slug: string) {
  return readServiceRequests()
    .filter((row): row is ServiceRequest => Boolean(row && typeof row === "object" && (row as ServiceRequest).slug === slug))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function addServiceRequest(input: Omit<ServiceRequest, "id" | "status" | "createdAt" | "doneAt" | "doneBy">) {
  const open = listServiceRequests(input.slug).find(
    (row) => row.table === input.table && row.kind === input.kind && row.status === "open",
  );
  if (open) return open;
  const next: ServiceRequest = {
    ...input,
    id: nid("R"),
    status: "open",
    createdAt: Date.now(),
    doneAt: null,
    doneBy: null,
  };
  writeServiceRequests([next, ...readServiceRequests()]);
  return next;
}

export function closeServiceRequest(slug: string, id: string, actor: string) {
  const all = readServiceRequests() as ServiceRequest[];
  const index = all.findIndex((row) => row.slug === slug && row.id === id);
  if (index < 0) return null;
  const current = all[index];
  if (current.status === "done") return current;
  const next = { ...current, status: "done" as const, doneAt: Date.now(), doneBy: actor };
  all[index] = next;
  writeServiceRequests(all);
  return next;
}

export function listFeedback(slug: string) {
  return readFeedback()
    .filter((row): row is GuestFeedback => Boolean(row && typeof row === "object" && (row as GuestFeedback).slug === slug))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function addFeedback(input: Omit<GuestFeedback, "id" | "createdAt">) {
  const existing = listFeedback(input.slug).find((row) => row.orderId === input.orderId);
  if (existing) return { ok: false as const, error: "Feedback already sent for this order." };
  const next: GuestFeedback = { ...input, id: nid("F"), createdAt: Date.now() };
  writeFeedback([next, ...readFeedback()]);
  return { ok: true as const, feedback: next };
}

export function recordRestaurantAudit(slug: string, actor: string, action: string, detail: string) {
  const next: RestaurantAudit = { id: nid("A"), slug, actor, action, detail, at: Date.now() };
  writeRestaurantAudit([next, ...readRestaurantAudit()].slice(0, 400));
  return next;
}

export function listRestaurantAudit(slug: string, limit = 80) {
  return readRestaurantAudit()
    .filter((row): row is RestaurantAudit => Boolean(row && typeof row === "object" && (row as RestaurantAudit).slug === slug))
    .slice(0, limit);
}

export function listDayCloses(slug: string) {
  return readDayCloses()
    .filter((row): row is DayClose => Boolean(row && typeof row === "object" && (row as DayClose).slug === slug))
    .sort((a, b) => b.closedAt - a.closedAt);
}

export function buildDayClose(slug: string, closedBy: string): DayClose {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const tickets = listKitchenTickets(slug).filter((ticket) => !ticket.stayId && !ticket.roomToken && ticket.placedAt >= start.getTime());
  const live = tickets.filter((ticket) => !ticket.cancelled);
  const paid = live.filter((ticket) => ticket.paid && !ticket.refunded);
  const unpaid = live.filter((ticket) => !ticket.paid);
  const collected = collectedOpenSplitAmount(
    slug,
    unpaid.map((ticket) => ticket.id),
  );
  return {
    id: nid("C"),
    slug,
    closedAt: Date.now(),
    closedBy,
    paidTotal: paid.reduce((sum, ticket) => sum + saleAmount(ticket), 0) + collected,
    payLaterTotal:
      paid.filter((ticket) => ticket.pay === "later").reduce((sum, ticket) => sum + ticket.total, 0) +
      collectedOpenSplitAmount(
        slug,
        unpaid.filter((ticket) => ticket.pay === "later").map((ticket) => ticket.id),
      ),
    payNowTotal:
      paid.filter((ticket) => ticket.pay === "now").reduce((sum, ticket) => sum + ticket.total, 0) +
      collectedOpenSplitAmount(
        slug,
        unpaid.filter((ticket) => ticket.pay === "now").map((ticket) => ticket.id),
      ),
    unpaidTotal: unpaid.reduce((sum, ticket) => sum + ticket.total, 0) - collected,
    refundTotal: live.filter((ticket) => ticket.refunded).reduce((sum, ticket) => sum + ticket.total, 0),
    discountTotal: live.reduce((sum, ticket) => sum + (ticket.discount || 0), 0),
    cancelled: tickets.filter((ticket) => ticket.cancelled).length,
    orders: tickets.length,
  };
}

export function saveDayClose(close: DayClose) {
  writeDayCloses([close, ...readDayCloses()]);
  return close;
}
