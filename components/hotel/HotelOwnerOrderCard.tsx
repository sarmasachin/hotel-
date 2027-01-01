"use client";

import { formatHotelRupee } from "@/lib/demo-hotel";
import { kitchenTimeline, type KitchenStatus } from "@/lib/cart-storage";
import { HoPill, orderTone } from "@/components/hotel/HotelOwnerUi";
import { OwnerBillSend } from "@/components/owner/OwnerBillSend";
import { orderSlaInfo, orderWhatsAppUrl } from "@/components/hotel/hotel-orders-utils";
import { IconPrinter } from "@/components/hotel/HotelOwnerBillsIcons";
import { IconPhone, IconWhatsApp } from "@/components/hotel/HotelOwnerGuestIcons";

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

const STAGE_ORDER: KitchenStatus[] = ["received", "preparing", "ready", "served"];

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
  if (ageMin < 60) return `${when} · ${ageMin}m ago`;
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
  onPrintKot,
}: {
  slug: string;
  hotelName: string;
  gstin: string;
  order: ServiceOrder;
  now: number;
  busy: boolean;
  onPatch: (body: Record<string, unknown>, busyKey: string, fallbackError: string) => void;
  onPrintKot?: (order: ServiceOrder) => void;
}) {
  const source = orderSourceOf(order);
  const sourceInfo = SOURCE_META[source];
  const isRoom = source === "room";
  const next = NEXT[order.kitchen];
  const step = kitchenTimeline.find((e) => e.id === order.kitchen);
  const stageIdx = STAGE_ORDER.indexOf(order.kitchen);
  const sla = orderSlaInfo(order.placedAt, order.kitchen, now);
  const statusCardCls =
    order.kitchen === "received"
      ? "is-received"
      : order.kitchen === "ready"
        ? "is-ready"
        : order.kitchen === "served"
          ? "is-served"
          : "";
  const ctaCls =
    order.kitchen === "preparing"
      ? "ho-ord-cta is-prep"
      : order.kitchen === "ready"
        ? "ho-ord-cta is-ready"
        : "ho-ord-cta";

  return (
    <li className={`ho-ord-card ${statusCardCls}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-base font-extrabold tracking-tight text-[#0f1224]">
              #{order.id}
            </p>
            <HoPill tone={sourceInfo.tone}>{sourceInfo.label}</HoPill>
            {isRoom ? (
              <span className="rounded-full bg-[#f4f6fb] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                Room charge
              </span>
            ) : order.paid ? (
              <HoPill tone="ok">Paid{order.paidMethod ? ` · ${order.paidMethod.toUpperCase()}` : ""}</HoPill>
            ) : order.claim ? (
              <HoPill tone="warn">UPI claimed · verify</HoPill>
            ) : (
              <HoPill tone="neutral">{order.pay === "now" ? "Pay Now · unpaid" : "Pay Later"}</HoPill>
            )}
          </div>
          <p className="text-xs font-medium text-[#64748b]">
            <span className="font-bold text-[#334155]">{order.tableLabel}</span>
            {" · "}
            {order.name}
            {order.phone && !isRoom ? ` · ${order.phone}` : ""}
            {" · "}
            {formatOrderWhen(order.placedAt, now)}
          </p>
          {order.address ? <p className="text-xs text-[#475569]">Delivery: {order.address}</p> : null}
          {order.note ? (
            <p className="inline-flex rounded-lg border border-indigo-100 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-indigo-800">
              Note: {order.note}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {sla ? <span className={`ho-ord-sla ${sla.cls}`}>{sla.label}</span> : null}
            <HoPill tone={orderTone(order.kitchen)}>{step?.title || order.kitchen}</HoPill>
          </div>
          <div className="hidden flex-wrap items-center gap-1 sm:flex" aria-label="Order progress">
            {STAGE_ORDER.map((st, idx) => {
              const cls = idx < stageIdx ? "is-done" : idx === stageIdx ? "is-now" : "";
              const lbl = st === "received" ? "New" : st === "preparing" ? "Prep" : st === "ready" ? "Ready" : "Served";
              return (
                <span key={st} className={`ho-ord-step ${cls}`}>
                  {lbl}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-[#eef1f8] bg-[#fcfdff]">
        <table className="w-full min-w-[360px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#eef1f8] bg-[#f8fafd] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#64748b]">
              <th className="px-4 py-2.5">Item</th>
              <th className="px-4 py-2.5 text-center">Qty</th>
              <th className="px-4 py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f4fa]">
            {order.lines.map((line) => (
              <tr key={line.id}>
                <td className="px-4 py-2.5 text-sm font-semibold text-[#13162b]">{line.name}</td>
                <td className="px-4 py-2.5 text-center">
                  <span className="inline-flex min-w-[26px] items-center justify-center rounded-lg bg-[#eef1f7] px-2 py-0.5 font-bold tabular-nums text-[#334155]">
                    {line.qty}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right text-sm font-bold tabular-nums text-[#13162b]">
                  {formatHotelRupee(line.price * line.qty)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f8] pt-4">
        <div className="flex items-baseline gap-2.5">
          <span className="ho-ord-total">{formatHotelRupee(order.total)}</span>
          <span className="text-xs font-semibold text-[#64748b]">
            {isRoom ? "Charged to room folio" : order.paid ? "Payment settled" : "Payment pending"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onPrintKot ? (
            <button
              type="button"
              onClick={() => onPrintKot(order)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-3.5 text-xs font-bold text-[#334155] hover:border-[#c7d2fe] hover:bg-[#f8f7ff]"
            >
              <IconPrinter className="h-3.5 w-3.5" />
              Print KOT
            </button>
          ) : null}
          {!isRoom && order.phone ? (
            <>
              <a
                href={`tel:${order.phone}`}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-3 text-xs font-bold text-[#334155] hover:bg-[#f8fafc]"
              >
                <IconPhone className="h-3.5 w-3.5" />
                Call
              </a>
              <a
                href={orderWhatsAppUrl(hotelName, order)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-3 text-xs font-bold text-[#166534] hover:bg-[#dcfce7]"
              >
                <IconWhatsApp className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            </>
          ) : null}
          {!isRoom && !order.paid && !order.cancelled ? (
            <>
              {order.claim ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPatch({ id: order.id, action: "reject_claim" }, order.id, "Couldn't reject this payment claim.")}
                  className="h-9 rounded-full border border-red-200 bg-red-50 px-3.5 text-xs font-bold text-red-700 hover:bg-red-100"
                >
                  Not received
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => onPatch({ id: order.id, action: "mark_paid", paidMethod: "upi" }, order.id, "Couldn't mark this order paid.")}
                className="h-9 rounded-full border border-[#e2e8f0] bg-white px-3.5 text-xs font-bold text-[#334155] hover:border-indigo-200 hover:bg-indigo-50/40"
              >
                Paid UPI
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onPatch({ id: order.id, action: "mark_paid", paidMethod: "cash" }, order.id, "Couldn't mark this order paid.")}
                className="h-9 rounded-full border border-[#e2e8f0] bg-white px-3.5 text-xs font-bold text-[#334155] hover:border-emerald-200 hover:bg-emerald-50/40"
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
              className={`${ctaCls} disabled:opacity-60`}
            >
              {busy ? "Updating…" : LABEL[order.kitchen]}
            </button>
          ) : (
            <HoPill tone="ok">Delivered</HoPill>
          )}
        </div>
      </div>

      {!isRoom && !order.cancelled ? (
        <div className="mt-3 border-t border-[#eef1f8] pt-3">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#8b93a7]">Send bill to guest</p>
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
