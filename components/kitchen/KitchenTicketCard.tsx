"use client";

import { formatRupee } from "@/lib/format-rupee";
import type { KitchenStatus } from "@/lib/cart-storage";
import { printKitchenKot } from "@/lib/kitchen-kot";
import { ACTION_LABEL, NEXT_STATUS, formatElapsed, kitchenStatusLabel } from "@/components/kitchen/kitchen-ui";

export type KitchenOrder = {
  id: string;
  slug: string;
  tableLabel: string;
  pay: "later" | "now";
  claim: boolean;
  paid: boolean;
  refunded?: boolean;
  kitchen: KitchenStatus;
  cancelled?: boolean;
  placedAt: number;
  updatedAt: number;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  name: string;
  note: string;
  channel?: string;
  address?: string;
};

function statusClass(status: KitchenStatus) {
  if (status === "received") return "bg-[#fff6e5] text-[#d09212]";
  if (status === "preparing") return "bg-[#f4f1ff] text-[#7c5cfc]";
  if (status === "ready") return "bg-[#e9fbf3] text-[#1f9d63]";
  return "bg-[#eef1f6] text-[#5d6578]";
}

function payLabel(order: KitchenOrder) {
  if (order.refunded) return "Refunded";
  if (order.paid) return "Paid · reception confirmed";
  if (order.pay === "later") return "Pay later · unpaid";
  if (order.claim) return "UPI claimed · confirm at reception";
  return "Pay now · waiting UPI";
}

export function KitchenTicketCard({
  order,
  restaurantName,
  now,
  pulse,
  busy,
  onAdvance,
}: {
  order: KitchenOrder;
  restaurantName: string;
  now: number;
  pulse: boolean;
  busy: boolean;
  onAdvance: () => void;
}) {
  const next = NEXT_STATUS[order.kitchen];
  const isNew = order.kitchen === "received";

  return (
    <article className="kitchen-fade-up rounded-[24px] border border-[#eceef5] bg-white p-4 shadow-[0_10px_30px_rgba(31,36,48,0.04)] md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-lg font-semibold tracking-tight text-[#1f2430]">{order.id}</p>
            {isNew ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff6e5] px-2.5 py-1 text-[11px] font-semibold text-[#d09212]">
                <span className={`h-1.5 w-1.5 rounded-full bg-[#d09212] ${pulse ? "opacity-100" : "opacity-40"}`} />
                New
              </span>
            ) : null}
          </div>
          <p className="mt-1 truncate text-sm text-[#5d6578]">
            {order.tableLabel} · {order.name || "Guest"}
          </p>
          <p className="mt-1 text-sm font-semibold text-[#8b93a7]">{formatElapsed(now - order.placedAt)}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClass(order.kitchen)}`}>
          {(order.channel === "delivery" || order.tableLabel === "Delivery") && order.kitchen === "served"
            ? "Delivered"
            : kitchenStatusLabel(order.kitchen)}
        </span>
      </div>

      <ul className="mt-4 space-y-2">
        {order.lines.map((line) => (
          <li key={line.id} className="flex items-start justify-between gap-3 text-sm">
            <span className="font-semibold text-[#1f2430]">
              {line.qty} × {line.name}
            </span>
            <span className="shrink-0 text-[#5d6578]">{formatRupee(line.price * line.qty)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-[#eceef5] pt-3">
        <div className="min-w-0 text-sm text-[#5d6578]">
          <p className="text-base font-semibold text-[#1f2430]">{formatRupee(order.total)}</p>
          <p className="mt-1">{payLabel(order)}</p>
          {order.note ? <p className="mt-1 text-[#1f2430]">Note: {order.note}</p> : null}
          {order.address ? <p className="mt-1 text-[#1f2430]">Deliver to {order.address}</p> : null}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => printKitchenKot(restaurantName, order)}
            className="h-11 rounded-full border border-[#eceef5] bg-white px-4 text-sm font-semibold text-[#1f2430]"
          >
            Print KOT
          </button>
          {next ? (
            <button
              type="button"
              disabled={busy}
              onClick={onAdvance}
              className="h-11 min-w-[10rem] rounded-full bg-[#7c5cfc] px-5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Updating…" : order.channel === "delivery" && order.kitchen === "ready" ? "Mark delivered" : ACTION_LABEL[order.kitchen]}
            </button>
          ) : (
            <p className="text-sm font-semibold text-[#1f9d63]">{order.channel === "delivery" ? "Delivered" : "Served"}</p>
          )}
        </div>
      </div>
    </article>
  );
}
