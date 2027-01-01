"use client";

import Link from "next/link";
import { cartHref, menuHref } from "@/lib/paths";
import type { MenuRestaurant } from "@/lib/demo-menu";

export function CartTableNotice({
  restaurant,
  onSelectHref,
}: {
  restaurant: MenuRestaurant;
  onSelectHref: (href: string) => void;
}) {
  if (restaurant.isHotelVenue && (restaurant.tableOptions || []).length > 0) {
    return (
      <div className="mt-4 rounded-2xl border border-[#e3d2bc] bg-[#fffdf9] p-4 shadow-[0_6px_18px_rgba(54,34,16,0.05)]">
        <label className="cafe-cart-label" htmlFor="cart-table-picker">
          Choose your dining table
        </label>
        <select
          id="cart-table-picker"
          defaultValue=""
          onChange={(event) => {
            const id = event.target.value;
            if (!id) return;
            onSelectHref(cartHref(restaurant.slug, id));
          }}
          className="cafe-cart-input bg-white"
        >
          <option value="">Select table…</option>
          {(restaurant.tableOptions || []).map((table) => (
            <option key={table.id} value={table.id}>
              {table.label}
            </option>
          ))}
        </select>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => onSelectHref(cartHref(restaurant.slug, null, true))}
            className="rounded-full border border-[#dfd2bf] bg-[#faf4ea] px-3.5 py-1.5 font-bold text-[#4b3a2c] transition hover:border-[#b07335] hover:bg-white"
          >
            Switch to Takeaway
          </button>
          <button
            type="button"
            onClick={() => onSelectHref(cartHref(restaurant.slug, null, false, true))}
            className="rounded-full border border-[#dfd2bf] bg-[#faf4ea] px-3.5 py-1.5 font-bold text-[#4b3a2c] transition hover:border-[#b07335] hover:bg-white"
          >
            Switch to Delivery
          </button>
        </div>
        <p className="mt-2.5 text-[11px] text-[#7b6a58]">
          Or browse again:{" "}
          <Link href={menuHref(restaurant.slug, null)} className="font-semibold text-[#8a5c2a] underline underline-offset-2">
            back to menu
          </Link>
        </p>
      </div>
    );
  }
  return (
    <p className="mt-4 rounded-2xl border border-[#e3d2bc] bg-[#fffaf2] px-4 py-3 text-xs font-medium text-[#6e5030]">
      Scan the table QR to place a dine-in order.
    </p>
  );
}

export function PayButton({
  selected,
  onClick,
  title,
  detail,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  detail: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`cafe-pay-card ${selected ? "is-selected" : ""}`}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="text-[13.5px] font-bold tracking-tight">{title}</span>
        <span className="cafe-pay-dot" aria-hidden>
          ✓
        </span>
      </span>
      <span className={`mt-1.5 text-[11.5px] leading-snug ${selected ? "text-[#e3d3bc]" : "text-[#786552]"}`}>
        {detail}
      </span>
    </button>
  );
}

export function QtyControl({
  count,
  onAdd,
  onRemove,
}: {
  count: number;
  onAdd: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="cafe-cart-qty">
      <button
        type="button"
        onClick={onRemove}
        className="flex h-9 w-9 items-center justify-center text-base leading-none hover:opacity-80"
        aria-label="Remove one"
      >
        −
      </button>
      <span className="min-w-5 text-center text-xs font-extrabold tabular-nums">
        {count}
      </span>
      <button
        type="button"
        onClick={onAdd}
        className="flex h-9 w-9 items-center justify-center text-base leading-none hover:opacity-80"
        aria-label="Add one"
      >
        +
      </button>
    </div>
  );
}
