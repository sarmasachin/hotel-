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
      <div className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3.5">
        <label className="block text-xs font-semibold text-neutral-800" htmlFor="cart-table-picker">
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
          className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-900 outline-none focus:border-neutral-900"
        >
          <option value="">Select table…</option>
          {(restaurant.tableOptions || []).map((table) => (
            <option key={table.id} value={table.id}>
              {table.label}
            </option>
          ))}
        </select>
        <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => onSelectHref(cartHref(restaurant.slug, null, true))}
            className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 font-semibold text-neutral-800"
          >
            Switch to Takeaway
          </button>
          <button
            type="button"
            onClick={() => onSelectHref(cartHref(restaurant.slug, null, false, true))}
            className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 font-semibold text-neutral-800"
          >
            Switch to Delivery
          </button>
        </div>
        <p className="mt-2 text-[11px] text-neutral-500">
          Or browse again: <Link href={menuHref(restaurant.slug, null)} className="underline">back to menu</Link>
        </p>
      </div>
    );
  }
  return (
    <p className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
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
      className={`rounded-2xl border px-3 py-3 text-left ${
        selected ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white"
      }`}
    >
      <span className="block text-sm font-semibold">{title}</span>
      <span className={`mt-1 block text-xs ${selected ? "text-neutral-200" : "text-neutral-500"}`}>{detail}</span>
    </button>
  );
}

export function QtyControl({ count, onAdd, onRemove }: { count: number; onAdd: () => void; onRemove: () => void }) {
  return (
    <div className="inline-flex h-10 items-center rounded-full border border-neutral-900">
      <button type="button" onClick={onRemove} className="h-10 w-10 text-lg leading-none" aria-label="Remove one">
        −
      </button>
      <span className="min-w-5 text-center text-sm font-semibold">{count}</span>
      <button type="button" onClick={onAdd} className="h-10 w-10 text-lg leading-none" aria-label="Add one">
        +
      </button>
    </div>
  );
}
