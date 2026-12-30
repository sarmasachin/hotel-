import { emitSession } from "@/lib/session-bus";

export type PayChoice = "later" | "now";

/** Kitchen progress for the guest tracking page. */
export type KitchenStatus = "received" | "preparing" | "ready" | "served";

export type PlacedOrder = {
  id: string;
  pay: PayChoice;
  name: string;
  phone: string;
  email: string;
  note: string;
  claim: boolean;
  /** Reception confirmed payment. Guest cannot set this. */
  paid?: boolean;
  refunded?: boolean;
  cancelled?: boolean;
  table?: string | null;
  tableLabel: string;
  channel?: "dinein" | "takeaway" | "delivery";
  address?: string;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  /** Unix ms when the guest placed the order. */
  placedAt: number;
  /**
   * Explicit kitchen step from staff board.
   * When missing, the tracking page uses demo timing from placedAt.
   */
  kitchen?: KitchenStatus;
};

function cartKey(slug: string) {
  return `rqm-cart:${slug}`;
}

function orderKey(slug: string) {
  return `rqm-order:${slug}`;
}

function shotKey(slug: string) {
  return `rqm-shot:${slug}`;
}

const KITCHEN_STEPS: KitchenStatus[] = ["received", "preparing", "ready", "served"];

export function readCart(slug: string): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(cartKey(slug));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const qty: Record<string, number> = {};
    for (const [id, value] of Object.entries(parsed)) {
      const count = Number(value);
      if (Number.isInteger(count) && count > 0 && count <= 20) qty[id] = count;
    }
    return qty;
  } catch {
    return {};
  }
}

export function writeCart(slug: string, qty: Record<string, number>) {
  sessionStorage.setItem(cartKey(slug), JSON.stringify(qty));
}

const orderMemo = new Map<string, { raw: string | null; order: PlacedOrder | null }>();

function parseOrder(raw: string | null): PlacedOrder | null {
  if (!raw) return null;
  try {
    const order = JSON.parse(raw) as PlacedOrder;
    if (!order?.id || !Array.isArray(order.lines) || order.lines.length === 0) return null;
    const placedAt =
      typeof order.placedAt === "number" && Number.isFinite(order.placedAt) && order.placedAt > 0
        ? order.placedAt
        : Date.now();
    const kitchen =
      order.kitchen && KITCHEN_STEPS.includes(order.kitchen) ? order.kitchen : undefined;
    return {
      ...order,
      claim: order.claim === true,
      paid: order.paid === true,
      refunded: order.refunded === true,
      cancelled: order.cancelled === true,
      table: typeof order.table === "string" ? order.table : order.table ?? null,
      placedAt,
      kitchen,
    };
  } catch {
    return null;
  }
}

export function getOrderSnapshot(slug: string): PlacedOrder | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(orderKey(slug));
  const hit = orderMemo.get(slug);
  if (hit && hit.raw === raw) return hit.order;
  const order = parseOrder(raw);
  orderMemo.set(slug, { raw, order });
  return order;
}

export function readOrder(slug: string): PlacedOrder | null {
  return getOrderSnapshot(slug);
}

export function writeOrder(slug: string, order: PlacedOrder) {
  sessionStorage.setItem(orderKey(slug), JSON.stringify(order));
  orderMemo.delete(slug);
  emitSession();
}

export function getShotSnapshot(slug: string) {
  if (typeof window === "undefined") return "";
  const value = sessionStorage.getItem(shotKey(slug));
  return value && value.startsWith("data:image/") ? value : "";
}

export function readShot(slug: string) {
  return getShotSnapshot(slug);
}

export function writeShot(slug: string, dataUrl: string) {
  sessionStorage.setItem(shotKey(slug), dataUrl);
  emitSession();
}

export function clearShot(slug: string) {
  sessionStorage.removeItem(shotKey(slug));
  emitSession();
}

export function clearOrder(slug: string) {
  sessionStorage.removeItem(orderKey(slug));
  sessionStorage.removeItem(shotKey(slug));
  orderMemo.delete(slug);
  emitSession();
}

export function claimPayment(slug: string): PlacedOrder | null {
  const order = readOrder(slug);
  if (!order || order.pay !== "now") return order;
  const next = { ...order, claim: true };
  writeOrder(slug, next);
  void fetch("/api/orders", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug, id: order.id, claim: true }),
  }).catch(() => {});
  return next;
}

/**
 * Demo kitchen timing until a real staff board writes `order.kitchen`.
 * received → preparing (~40s) → ready (~3 min) → served (~8 min).
 */
export function resolveKitchenStatus(order: PlacedOrder, now = Date.now()): KitchenStatus {
  if (order.kitchen) return order.kitchen;
  const elapsed = Math.max(0, now - order.placedAt);
  if (elapsed >= 8 * 60 * 1000) return "served";
  if (elapsed >= 3 * 60 * 1000) return "ready";
  if (elapsed >= 40 * 1000) return "preparing";
  return "received";
}

export function kitchenStepIndex(status: KitchenStatus) {
  return KITCHEN_STEPS.indexOf(status);
}

export const kitchenTimeline: {
  id: KitchenStatus;
  title: string;
  detail: string;
}[] = [
  {
    id: "received",
    title: "Order received",
    detail: "The kitchen has your order and is lining it up.",
  },
  {
    id: "preparing",
    title: "Preparing",
    detail: "Your food is on the stove / being plated.",
  },
  {
    id: "ready",
    title: "Ready",
    detail: "Ready for the table. Staff will bring it out.",
  },
  {
    id: "served",
    title: "Served",
    detail: "Enjoy your meal. Ask staff if you need anything else.",
  },
];

export function orderOnTable(
  order: PlacedOrder,
  restaurant: { table: string | null; tableLabel: string; takeaway?: boolean; delivery?: boolean },
) {
  if (restaurant.delivery) return order.channel === "delivery" || order.tableLabel === "Delivery";
  if (restaurant.takeaway) return !order.table && (order.channel === "takeaway" || order.tableLabel === "Takeaway");
  if (order.table) return order.table === restaurant.table;
  if (!restaurant.table) return order.tableLabel === restaurant.tableLabel && order.channel !== "delivery" && order.channel !== "takeaway";
  return order.tableLabel === restaurant.tableLabel;
}

export function guestKitchenTimeline(mode: boolean | "takeaway" | "delivery") {
  if (mode === "delivery") {
    return kitchenTimeline.map((step) =>
      step.id === "ready"
        ? { ...step, detail: "Ready for delivery. The restaurant will send it to your address." }
        : step.id === "served"
          ? { ...step, title: "Delivered", detail: "Delivered. Enjoy your meal." }
          : step,
    );
  }
  if (!mode) return kitchenTimeline;
  return kitchenTimeline.map((step) =>
    step.id === "ready"
      ? { ...step, detail: "Ready for pickup. Collect it from the counter." }
      : step.id === "served"
        ? { ...step, detail: "Enjoy your meal." }
        : step,
  );
}

export function paymentLabel(order: PlacedOrder): { badge: string; detail: string } {
  if (order.cancelled) {
    return {
      badge: "Cancelled",
      detail: "This order was cancelled by the restaurant.",
    };
  }
  if (order.refunded) {
    return {
      badge: "Refunded",
      detail: "This payment was refunded. Nothing more is due on this order.",
    };
  }
  if (order.paid) {
    return {
      badge: "Paid",
      detail: "Reception confirmed this payment. Thank you.",
    };
  }
  if (order.pay === "later") {
    const delivery = order.channel === "delivery" || order.tableLabel === "Delivery";
    const takeaway = order.channel === "takeaway" || order.tableLabel === "Takeaway";
    return {
      badge: delivery ? "Unpaid · pay on delivery" : takeaway ? "Unpaid · pay at pickup" : "Unpaid · pay at the table",
      detail: "Kitchen can start. Reception will settle the bill when you are ready.",
    };
  }
  if (order.claim) {
    return {
      badge: "Payment claimed",
      detail: "You told staff you paid on UPI. The order stays unpaid until they confirm.",
    };
  }
  return {
    badge: "Waiting for UPI",
    detail: "Pay with UPI, then tap “I have paid”. Staff still have to confirm.",
  };
}
