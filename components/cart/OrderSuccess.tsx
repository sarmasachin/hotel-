"use client";

import Link from "next/link";
import { BackToWebsite } from "@/components/BackToWebsite";
import { useRouter } from "next/navigation";
import { clearOrder, orderOnTable, paymentLabel } from "@/lib/cart-storage";
import { useHydrated, usePlacedOrder } from "@/lib/use-guest-session";
import { formatRupee } from "@/lib/format-rupee";
import type { MenuRestaurant } from "@/lib/demo-menu";

export function OrderSuccess({
  restaurant,
  menuPath,
  payPath,
  trackPath,
}: {
  restaurant: MenuRestaurant;
  menuPath: string;
  payPath: string;
  trackPath: string;
}) {
  const router = useRouter();
  const ready = useHydrated();
  const stored = usePlacedOrder(restaurant.slug);
  const order = stored && orderOnTable(stored, restaurant) ? stored : null;

  if (!ready) return <div className="min-h-dvh bg-white" />;

  if (!order) {
    return (
      <div className="min-h-dvh bg-white text-neutral-900">
        <div className="mx-auto w-full max-w-md px-6 py-16 text-center">
          <BackToWebsite className="mb-6 inline-block text-sm font-medium text-neutral-600" />
          <h1 className="text-2xl font-semibold tracking-tight">No order yet</h1>
          <p className="mt-2 text-sm text-neutral-600">Place an order from the menu first.</p>
          <Link
            href={menuPath}
            className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
          >
            Back to menu
          </Link>
        </div>
      </div>
    );
  }

  const waiting = order.pay === "now" && !order.claim && !order.paid && !order.cancelled && !order.refunded;
  const pay = paymentLabel(order);

  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-5 pb-10 pt-12">
        <BackToWebsite className="mb-6 inline-block text-sm font-medium text-neutral-600" />
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-neutral-900 text-white">
          <CheckIcon />
        </div>
        <p className="mt-6 text-center text-sm text-neutral-500">{order.tableLabel}</p>
        <h1 className="mt-1 text-center text-3xl font-semibold tracking-tight">Order placed</h1>
        <p className="mx-auto mt-2 max-w-xs text-center text-sm leading-6 text-neutral-600">
          {pay.detail}
        </p>
        <p className="mt-6 text-center text-4xl font-semibold tracking-tight">{order.id}</p>
        <p className="mt-2 text-center">
          <span className="inline-flex rounded-full border border-neutral-300 px-3 py-1 text-sm">
            {pay.badge}
          </span>
        </p>

        <div className="mt-8 rounded-3xl border border-neutral-200 px-5 py-5">
          <ul className="space-y-3 text-sm">
            {order.lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-3">
                <span>
                  {line.qty} × {line.name}
                </span>
                <span className="text-neutral-600">{formatRupee(line.price * line.qty)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex justify-between border-t border-neutral-200 pt-4 font-semibold">
            <span>Total</span>
            <span>{formatRupee(order.total)}</span>
          </p>
          <p className="mt-4 text-sm text-neutral-600">
            {order.name} · {order.phone}
            {order.email ? ` · ${order.email}` : ""}
            {order.note ? ` · ${order.note}` : ""}
          </p>
          {order.address ? <p className="mt-1 text-sm text-neutral-600">Deliver to {order.address}</p> : null}
        </div>

        <div className="mt-8 space-y-3">
          <Link
            href={trackPath}
            className="flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
          >
            Track this order
          </Link>
          {waiting ? (
            <Link
              href={payPath}
              className="flex h-12 w-full items-center justify-center rounded-full border border-neutral-300 bg-white text-sm font-semibold"
            >
              Pay with UPI
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => {
              clearOrder(restaurant.slug);
              router.push(menuPath);
            }}
            className="h-12 w-full rounded-full border border-neutral-300 bg-white text-sm font-semibold"
          >
            More order
          </button>
        </div>
      </div>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M6 14.5 11.5 20 22 8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
