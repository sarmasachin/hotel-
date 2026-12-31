"use client";

import { useState } from "react";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { HotelPlacedOrder } from "@/lib/hotel-cart";
import { HotelCheckIcon } from "@/components/hotel/RoomServiceQty";

function formatPlacedTime(value?: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

export function RoomServiceSuccess({
  order,
  reception,
  prepTimeLabel,
  onOrderMore,
  onMenu,
}: {
  order: HotelPlacedOrder;
  reception?: string;
  prepTimeLabel?: string;
  onOrderMore: () => void;
  onMenu: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const totalItems = order.lines.reduce((sum, line) => sum + line.qty, 0);
  const placedText = formatPlacedTime(order.placedAt);
  const receptionText = reception?.trim() && reception.trim().toLowerCase() !== "reception"
    ? reception.trim()
    : "";

  async function copyOrderId() {
    try {
      await navigator.clipboard.writeText(order.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="hr-sans mt-5 pb-8">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#c4a574] text-[#1a1510]">
        <HotelCheckIcon />
      </div>
      <p className="mt-6 text-center text-sm text-[#d8d0c4]">{order.roomLabel}</p>
      <h2 className="hr-display mt-1 text-center text-3xl font-medium tracking-tight text-[#f4efe6]">
        Order placed
      </h2>
      <p className="mx-auto mt-2 max-w-xs text-center text-sm leading-6 text-[#d8d0c4]">
        Sent to the kitchen. This order is charged to your room.
      </p>

      <div className="mt-6 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c4a574]">
          Order ID
        </p>
        <div className="mt-1 flex items-center justify-center gap-3">
          <p className="text-4xl font-semibold tracking-tight text-[#f4efe6]">{order.id}</p>
          <button
            type="button"
            onClick={() => void copyOrderId()}
            className="rounded-full border border-[#f4efe6]/35 px-3 py-1 text-xs font-semibold text-[#f4efe6] transition hover:border-[#c4a574] hover:text-[#c4a574]"
          >
            {copied ? "Copied" : "Copy ID"}
          </button>
        </div>
        {placedText ? (
          <p className="mt-2 text-xs text-[#d8d0c4]">{placedText}</p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex rounded-full border border-[#f4efe6]/35 px-3 py-1 text-xs font-medium text-[#f4efe6]">
            Charged to room
          </span>
          <span className="inline-flex rounded-full border border-[#c4a574]/50 bg-[#c4a574]/15 px-3 py-1 text-xs font-medium text-[#f4efe6]">
            Est. prep time: {prepTimeLabel?.trim() || "~20–25 min"}
          </span>
        </div>
      </div>

      <div className="mt-7 rounded-3xl border border-[#f4efe6]/20 bg-black/25 px-5 py-5">
        <ul className="space-y-3 text-sm text-[#d8d0c4]">
          {order.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-3">
              <span>
                {line.qty} × {line.name}
              </span>
              <span className="shrink-0">{formatHotelRupee(line.price * line.qty)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex justify-between border-t border-[#f4efe6]/20 pt-4 font-semibold text-[#f4efe6]">
          <span>
            Total ({totalItems} {totalItems === 1 ? "item" : "items"})
          </span>
          <span>{formatHotelRupee(order.total)}</span>
        </p>
        <p className="mt-3 text-xs leading-5 text-[#d8d0c4]">
          No payment needed now — added to your room bill (GST/taxes settled at checkout).
        </p>

        <div className="mt-4 space-y-2 border-t border-[#f4efe6]/15 pt-4 text-sm text-[#d8d0c4]">
          <p className="break-words">
            {order.name} · {order.phone}
            {order.email ? ` · ${order.email}` : ""}
          </p>
          {order.note ? (
            <p className="rounded-xl border border-[#f4efe6]/15 bg-black/25 px-3 py-2 text-xs text-[#f4efe6]">
              <span className="font-semibold text-[#c4a574]">Note:</span> {order.note}
            </p>
          ) : null}
        </div>
      </div>

      <p className="mt-4 text-center text-xs leading-5 text-[#d8d0c4]">
        Need to change or cancel? Call reception{receptionText ? ` (${receptionText})` : ""} with
        Order ID <span className="font-semibold text-[#f4efe6]">{order.id}</span>.
      </p>

      <button
        type="button"
        onClick={onOrderMore}
        className="mt-6 h-12 w-full rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510]"
      >
        Order more
      </button>
      <button
        type="button"
        onClick={onMenu}
        className="mt-3 h-12 w-full rounded-full border border-[#f4efe6]/35 text-sm font-semibold text-[#f4efe6]"
      >
        ← Menu
      </button>
    </div>
  );
}
