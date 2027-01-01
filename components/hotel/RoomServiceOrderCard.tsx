"use client";

import { formatHotelRupee } from "@/lib/demo-hotel";
import { kitchenTimeline, type KitchenStatus } from "@/lib/cart-storage";
import { OwnerBillSend } from "@/components/owner/OwnerBillSend";

export type OrderSource = "room" | "dinein" | "takeaway" | "delivery";

export type ServiceOrder = {
  id: string;
  slug: string;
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

const NEXT_STATUS: Partial<Record<KitchenStatus, KitchenStatus>> = {
  received: "preparing",
  preparing: "ready",
  ready: "served",
};

const ACTION_LABEL: Partial<Record<KitchenStatus, string>> = {
  received: "Start preparing",
  preparing: "Mark ready",
  ready: "Mark served",
};

const SOURCE_LABEL: Record<OrderSource, string> = {
  room: "Room service",
  dinein: "Dine-in",
  takeaway: "Takeaway",
  delivery: "Delivery",
};

export function orderSourceOf(order: ServiceOrder): OrderSource {
  if (order.orderSource === "room" || order.orderSource === "dinein" || order.orderSource === "takeaway" || order.orderSource === "delivery") {
    return order.orderSource;
  }
  if (order.channel === "delivery") return "delivery";
  if (order.channel === "takeaway") return "takeaway";
  return order.tableLabel.toLowerCase().startsWith("room") ? "room" : "dinein";
}

export function formatElapsed(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s ago`;
  const mins = Math.floor(totalSec / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m ago`;
}

function maskName(name: string) {
  return name.replace(/[A-Za-z]/g, "*");
}

export function RoomServiceOrderCard({
  slug,
  hotelName,
  gstin,
  canSendBill,
  order,
  now,
  pulse,
  busy,
  onPatch,
}: {
  slug: string;
  hotelName: string;
  gstin: string;
  canSendBill: boolean;
  order: ServiceOrder;
  now: number;
  pulse: boolean;
  busy: boolean;
  onPatch: (body: Record<string, unknown>, busyKey: string, fallbackError: string) => void;
}) {
  const source = orderSourceOf(order);
  const isRoom = source === "room";
  const next = NEXT_STATUS[order.kitchen];
  const age = formatElapsed(now - order.placedAt);
  const step = kitchenTimeline.find((entry) => entry.id === order.kitchen);
  const isNew = order.kitchen === "received";

  return (
    <li className="fd-service-card">
      <div className="fd-room-top">
        <div>
          <div className="fd-row flex-wrap gap-1.5">
            <p className="text-xl font-semibold tracking-tight">{order.id}</p>
            <span className="fd-pill fd-pill-ended">{SOURCE_LABEL[source]}</span>
            {!isRoom ? (
              order.paid ? (
                <span className="fd-pill fd-pill-ready">Paid{order.paidMethod ? ` · ${order.paidMethod.toUpperCase()}` : ""}</span>
              ) : order.claim ? (
                <span className="fd-pill fd-pill-cleaning">UPI claimed</span>
              ) : (
                <span className="fd-pill fd-pill-ended">{order.pay === "now" ? "Pay Now" : "Pay Later"}</span>
              )
            ) : null}
            {isNew ? (
              <span className="fd-pill fd-pill-cleaning">
                <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#b86a12] ${pulse ? "opacity-100" : "opacity-40"}`} />
                New
              </span>
            ) : null}
          </div>
          <p className="fd-copy">
            {order.tableLabel} · {maskName(order.name)} · {age}
          </p>
          {order.address ? <p className="fd-copy">Delivery: {order.address}</p> : null}
        </div>
        <span className="fd-pill fd-pill-ended">{step?.title || order.kitchen}</span>
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {order.lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-3">
            <span>{line.qty} × {line.name}</span>
            <span className="text-[#5d6578]">{formatHotelRupee(line.price * line.qty)}</span>
          </li>
        ))}
      </ul>
      <div className="fd-actions flex-wrap gap-2">
        <div className="text-sm text-[#5d6578]">
          <p className="font-semibold text-[#1f2430]">{formatHotelRupee(order.total)}</p>
          <p>
            {isRoom ? "Room charge" : order.paid ? "Paid" : "Payment pending"}
            {order.note ? ` · Note: ${order.note}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isRoom && !order.paid && !order.cancelled ? (
            <>
              {order.claim ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPatch({ id: order.id, action: "reject_claim" }, order.id, "Couldn't reject claim.")}
                  className="fd-btn-ghost"
                >
                  Not received
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => onPatch({ id: order.id, action: "mark_paid", paidMethod: "upi" }, order.id, "Couldn't mark paid.")}
                className="fd-btn-ghost"
              >
                Paid UPI
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onPatch({ id: order.id, action: "mark_paid", paidMethod: "cash" }, order.id, "Couldn't mark paid.")}
                className="fd-btn-ghost"
              >
                Paid Cash
              </button>
            </>
          ) : null}
          {next ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onPatch({ id: order.id, kitchen: next }, order.id, "Couldn't update order.")}
              className="fd-btn"
            >
              {busy ? "Updating…" : ACTION_LABEL[order.kitchen] || "Advance"}
            </button>
          ) : (
            <p className="text-sm font-medium text-[#1f7a46]">Delivered</p>
          )}
        </div>
      </div>
      {canSendBill && !isRoom && !order.cancelled ? (
        <div className="mt-3 border-t border-[#eceef5] pt-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5d6578]">Send bill to guest</p>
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
