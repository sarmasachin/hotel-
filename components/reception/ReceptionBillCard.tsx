"use client";

import { useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import { ownerStatusLabel } from "@/lib/owner-status";
import { ReceptionTableMove } from "@/components/reception/ReceptionTableMove";
import { formatElapsed, paidMethodLabel, type PaidMethod } from "@/components/reception/reception-ui";
import type { KitchenStatus } from "@/lib/cart-storage";

export type ReceptionBill = {
  id: string;
  table: string | null;
  tableLabel: string;
  pay: "later" | "now";
  claim: boolean;
  paid: boolean;
  refunded?: boolean;
  kitchen: KitchenStatus;
  cancelled?: boolean;
  placedAt: number;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  name: string;
  phone: string;
  note: string;
  subtotal?: number;
  taxAmount?: number;
  taxPercent?: number;
  discount?: number;
  channel?: string;
  address?: string;
  paidMethod?: PaidMethod | null;
};

const PAY_METHODS: { id: PaidMethod; label: string }[] = [
  { id: "cash", label: "Cash" },
  { id: "upi", label: "UPI" },
  { id: "card", label: "Card" },
];

function statusLabel(order: ReceptionBill) {
  if (order.refunded) return "Refunded";
  if (order.paid) return "Paid";
  if (order.pay === "later") return "Pay later";
  if (order.claim) return "UPI claimed";
  return "Pay now";
}

function statusClass(order: ReceptionBill) {
  if (order.refunded) return "bg-[#fdecee] text-[#d1434b]";
  if (order.paid) return "bg-[#e9fbf3] text-[#1f9d63]";
  if (order.pay === "now" && order.claim) return "bg-[#f4f1ff] text-[#7c5cfc]";
  if (order.pay === "later") return "bg-[#fff6e5] text-[#d09212]";
  return "bg-[#eef5ff] text-[#3b82f6]";
}

export function ReceptionBillCard({
  slug,
  order,
  now,
  busy,
  onPaid,
  onReject,
  onMoved,
  splitLocked = false,
  settleNote = "",
}: {
  slug: string;
  order: ReceptionBill;
  now: number;
  busy: boolean;
  splitLocked?: boolean;
  settleNote?: string;
  onPaid: (method: PaidMethod) => void;
  onReject: () => void;
  onMoved: () => void;
}) {
  const subtotal = order.subtotal ?? order.lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const canSettle = !order.paid && !order.refunded && !order.cancelled && !splitLocked;
  const [method, setMethod] = useState<PaidMethod | "">(order.pay === "now" && order.claim ? "upi" : "");
  const [methodError, setMethodError] = useState("");
  return (
    <article className="rounded-[24px] border border-[#eceef5] bg-white p-4 shadow-[0_10px_30px_rgba(31,36,48,0.04)] md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold tracking-tight text-[#1f2430]">{order.id}</p>
          <p className="mt-1 truncate text-sm text-[#5d6578]">
            {order.tableLabel}
            {order.channel === "takeaway" && order.tableLabel !== "Takeaway" ? " · Takeaway" : ""}
            {order.channel === "delivery" && order.tableLabel !== "Delivery" ? " · Delivery" : ""}
            {" · "}
            {formatElapsed(now - order.placedAt)}
          </p>
          <p className="mt-1 truncate text-sm text-[#8b93a7]">
            {order.name || "Guest"}
            {order.phone ? ` · ${order.phone}` : ""}
          </p>
          {order.address ? <p className="mt-1 text-sm text-[#5d6578]">Deliver to {order.address}</p> : null}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClass(order)}`}>{statusLabel(order)}</span>
      </div>

      <ul className="mt-4 space-y-2">
        {order.lines.map((line) => (
          <li key={line.id} className="flex items-start justify-between gap-3 text-sm">
            <span className="text-[#1f2430]">
              {line.qty} × {line.name}
            </span>
            <span className="shrink-0 font-semibold text-[#1f2430]">{formatRupee(line.price * line.qty)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-1.5 border-t border-[#eceef5] pt-3 text-sm">
        <div className="flex justify-between text-[#5d6578]">
          <span>Subtotal</span>
          <span>{formatRupee(subtotal)}</span>
        </div>
        {order.discount ? (
          <div className="flex justify-between text-[#5d6578]">
            <span>Discount</span>
            <span>-{formatRupee(order.discount)}</span>
          </div>
        ) : null}
        <div className="flex justify-between text-[#5d6578]">
          <span>GST{order.taxPercent ? ` ${order.taxPercent}%` : ""}</span>
          <span>{formatRupee(order.taxAmount || 0)}</span>
        </div>
        <div className="flex justify-between text-base font-semibold text-[#1f2430]">
          <span>Total</span>
          <span>{formatRupee(order.total)}</span>
        </div>
      </div>

      <p className="mt-3 text-xs font-semibold text-[#7c5cfc]">Kitchen · {ownerStatusLabel(order.kitchen)}</p>
      {splitLocked ? <p className="mt-2 text-sm font-semibold text-[#7c5cfc]">This bill is split. Pay the shares above.</p> : null}
      {order.note ? <p className="mt-1 text-sm text-[#5d6578]">Note: {order.note}</p> : null}

      {canSettle && order.table ? (
        <ReceptionTableMove slug={slug} orderId={order.id} currentTable={order.table} onMoved={onMoved} />
      ) : null}

      {canSettle ? (
        <fieldset className="mt-4">
          <legend className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b93a7]">Payment received</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {PAY_METHODS.map((entry) => {
              const checked = method === entry.id;
              return (
                <label
                  key={entry.id}
                  className={`flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border text-sm font-semibold ${
                    checked ? "border-[#7c5cfc] bg-[#f4f1ff] text-[#7c5cfc]" : "border-[#eceef5] bg-[#f8f9fc] text-[#1f2430]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      setMethod(checked ? "" : entry.id);
                      setMethodError("");
                    }}
                    className="h-4 w-4 accent-[#7c5cfc]"
                  />
                  {entry.label}
                </label>
              );
            })}
          </div>
          {methodError ? <p className="mt-2 text-sm text-[#d1434b]">{methodError}</p> : null}
        </fieldset>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {order.refunded ? (
          <p className="text-sm font-semibold text-[#d1434b]">Refunded</p>
        ) : order.paid ? (
          <p className="text-sm font-semibold text-[#1f9d63]">
            Settled{order.paidMethod ? ` · ${paidMethodLabel(order.paidMethod)}` : settleNote ? ` · ${settleNote}` : ""}
          </p>
        ) : splitLocked ? null : (
          <>
            {order.pay === "now" && order.claim ? (
              <button
                type="button"
                disabled={busy}
                onClick={onReject}
                className="h-11 rounded-full border border-[#eceef5] px-4 text-sm font-semibold text-[#1f2430] disabled:opacity-60"
              >
                Reject claim
              </button>
            ) : null}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!method) {
                  setMethodError("Choose how payment was received.");
                  return;
                }
                onPaid(method);
              }}
              className="h-11 min-w-[9rem] rounded-full bg-[#7c5cfc] px-5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Updating…" : order.pay === "now" && order.claim ? "Confirm UPI" : "Mark paid"}
            </button>
          </>
        )}
      </div>
    </article>
  );
}
