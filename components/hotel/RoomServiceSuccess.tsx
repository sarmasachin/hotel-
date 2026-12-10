"use client";

import { formatHotelRupee } from "@/lib/demo-hotel";
import type { HotelPlacedOrder } from "@/lib/hotel-cart";
import { HotelCheckIcon } from "@/components/hotel/RoomServiceQty";

export function RoomServiceSuccess({
  order,
  onOrderMore,
  onMenu,
}: {
  order: HotelPlacedOrder;
  onOrderMore: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="mt-5 pb-8" style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}>
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#c4a574] text-[#1a1510]">
        <HotelCheckIcon />
      </div>
      <p className="mt-6 text-center text-sm text-[#d8d0c4]">{order.roomLabel}</p>
      <h2
        className="mt-1 text-center text-3xl font-medium tracking-tight text-[#f4efe6]"
        style={{ fontFamily: "var(--font-hotel-display), serif" }}
      >
        Order placed
      </h2>
      <p className="mx-auto mt-2 max-w-xs text-center text-sm leading-6 text-[#d8d0c4]">
        Sent to the kitchen. This order is charged to your room.
      </p>
      <p className="mt-6 text-center text-4xl font-semibold tracking-tight text-[#f4efe6]">{order.id}</p>
      <p className="mt-2 text-center">
        <span className="inline-flex rounded-full border border-[#f4efe6]/35 px-3 py-1 text-sm text-[#f4efe6]">
          Charged to room
        </span>
      </p>
      <div className="mt-8 rounded-3xl border border-[#f4efe6]/20 px-5 py-5">
        <ul className="space-y-3 text-sm text-[#d8d0c4]">
          {order.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-3">
              <span>
                {line.qty} × {line.name}
              </span>
              <span>{formatHotelRupee(line.price * line.qty)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex justify-between border-t border-[#f4efe6]/20 pt-4 font-semibold text-[#f4efe6]">
          <span>Total</span>
          <span>{formatHotelRupee(order.total)}</span>
        </p>
        <p className="mt-4 text-sm text-[#d8d0c4]">
          {order.name} · {order.phone}
          {order.email ? ` · ${order.email}` : ""}
          {order.note ? ` · ${order.note}` : ""}
        </p>
      </div>
      <button
        type="button"
        onClick={onOrderMore}
        className="mt-8 h-12 w-full rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510]"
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
