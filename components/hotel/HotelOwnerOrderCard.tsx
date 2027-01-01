"use client";

import { formatHotelRupee } from "@/lib/demo-hotel";
import { kitchenTimeline, type KitchenStatus } from "@/lib/cart-storage";
import { HoPill, orderTone } from "@/components/hotel/HotelOwnerUi";
import { OwnerBillSend } from "@/components/owner/OwnerBillSend";

export type OrderSource = "room" | "dinein" | "takeaway" | "delivery";

export type ServiceOrder = {
  id: string;
  tableLabel: string;
  kitchen: KitchenStatus;
  placedAt: number;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  name: string;
  phone?: string;
  email?: string;
  note: string;
  pay?: "later" | "now";
  claim?: boolean;
  paid?: boolean;
  paidMethod?: "cash" | "upi" | "card" | "online" | null;
  table?: string | null;
  subtotal?: number;
  taxAmount?: number;
  discount?: number;
  billId?: string | null;
  channel?: "dinein" | "takeaway" | "delivery";
  orderSource?: OrderSource;
  address?: string;
  cancelled?: boolean;
};

const NEXT: Partial<Record<KitchenStatus, KitchenStatus>> = {
  received: "preparing",
  preparing: "ready",
  ready: "served",
};

const LABEL: Partial<Record<KitchenStatus, string>> = {
  received: "Start preparing",
  preparing: "Mark ready",
  ready: "Mark served",
};

const SOURCE_META: Record<OrderSource, { label: string; tone: "brand" | "ok" | "warn" | "info" }> = {
  room: { label: "Room service", tone: "brand" },
  dinein: { label: "Dine-in table", tone: "info" },
  takeaway: { label: "Takeaway", tone: "warn" },
  delivery: { label: "Delivery", tone: "ok" },
};

export function orderSourceOf(order: ServiceOrder): OrderSource {
  if (order.orderSource === "room" || order.orderSource === "dinein" || order.orderSource === "takeaway" || order.orderSource === "delivery") {
    return order.orderSource;
  }
  if (order.channel === "delivery") return "delivery";
  if (order.channel === "takeaway") return "takeaway";
  return order.tableLabel.toLowerCase().startsWith("room") ? "room" : "dinein";
}

export function formatOrderWhen(placedAt: number, now: number) {
  const ageMin = Math.max(0, Math.floor((now - placedAt) / 60000));
  const when = new Date(placedAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  if (ageMin < 60) return `${when} · ${ageMin} min ago`;
  return when;
}

export function HotelOwnerOrderCard({
  slug,
  hotelName,
  gstin,
  order,
  now,
  busy,
  onPatch,
}: {
  slug: string;
  hotelName: string;
  gstin: string;
  order: ServiceOrder;
  now: number;
  busy: boolean;
  onPatch: (body: Record<string, unknown>, busyKey: string, fallbackError: string) => void;
}) {
  const source = orderSourceOf(order);
  const sourceInfo = SOURCE_META[source];
  const isRoom = source === "room";
  const next = NEXT[order.kitchen];
  const step = kitchenTimeline.find((e) => e.id === order.kitchen);

  return (
    <li className="ho-card px-5 py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-lg font-semibold tracking-tight">#{order.id}</p>
            <HoPill tone={sourceInfo.tone}>{sourceInfo.label}</HoPill>
            {!isRoom ? (
              order.paid ? (
                <HoPill tone="ok">Paid{order.paidMethod ? ` · ${order.paidMethod.toUpperCase()}` : ""}</HoPill>
              ) : order.claim ? (
                <HoPill tone="warn">UPI claimed · verify</HoPill>
              ) : (
                <HoPill tone="neutral">{order.pay === "now" ? "Pay Now · unpaid" : "Pay Later"}</HoPill>
              )
            ) : null}
          </div>
          <p className="mt-1 text-sm text-[#64748b]">
            {order.tableLabel} · {order.name}{order.phone && !isRoom ? ` · ${order.phone}` : ""} · {formatOrderWhen(order.placedAt, now)}
          </p>
          {order.address ? <p className="mt-1 text-xs text-[#475569]">Delivery: {order.address}</p> : null}
          {order.note ? <p className="mt-1 text-xs font-medium text-[#7c5cfc]">Note: {order.note}</p> : null}
        </div>
        <HoPill tone={orderTone(order.kitchen)}>{step?.title || order.kitchen}</HoPill>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="ho-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line) => (
              <tr key={line.id}>
                <td className="font-semibold">{line.name}</td>
                <td>{line.qty}</td>
                <td className="font-semibold">{formatHotelRupee(line.price * line.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eceef5] pt-4">
        <p className="text-sm font-semibold">
          {formatHotelRupee(order.total)} · {isRoom ? "room charge" : order.paid ? "payment settled" : "payment pending"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {!isRoom && !order.paid && !order.cancelled ? (
            <>
              {order.claim ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPatch({ id: order.id, action: "reject_claim" }, order.id, "Couldn't reject this payment claim.")}
                  className="ho-btn-ghost"
                >
                  Not received
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => onPatch({ id: order.id, action: "mark_paid", paidMethod: "upi" }, order.id, "Couldn't mark this order paid.")}
                className="ho-btn-ghost"
              >
                Paid UPI
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onPatch({ id: order.id, action: "mark_paid", paidMethod: "cash" }, order.id, "Couldn't mark this order paid.")}
                className="ho-btn-ghost"
              >
                Paid Cash
              </button>
            </>
          ) : null}
          {next ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onPatch({ id: order.id, kitchen: next }, order.id, "Couldn't update the order status. Please try again.")}
              className="ho-btn"
            >
              {busy ? "Updating…" : LABEL[order.kitchen]}
            </button>
          ) : (
            <HoPill tone="ok">Delivered</HoPill>
          )}
        </div>
      </div>
      {!isRoom && !order.cancelled ? (
        <div className="mt-3 border-t border-[#eef1f7] pt-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#64748b]">Send bill to guest</p>
          <OwnerBillSend
            slug={slug}
            restaurantName={hotelName}
            gstin={gstin}
            order={{
              id: order.id,
              tableLabel: order.tableLabel,
              table: order.table ?? null,
              address: order.address,
              name: order.name,
              phone: order.phone || "",
              email: order.email || "",
              lines: order.lines,
              subtotal: order.subtotal,
              taxAmount: order.taxAmount,
              discount: order.discount,
              total: order.total,
              billId: order.billId,
              paid: order.paid,
            }}
          />
        </div>
      ) : null}
    </li>
  );
}
