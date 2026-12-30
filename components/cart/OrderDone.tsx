"use client";

import { useEffect } from "react";
import Link from "next/link";
import { BackToWebsite } from "@/components/BackToWebsite";
import { formatRupee } from "@/lib/format-rupee";
import { clearOrder, type PlacedOrder } from "@/lib/cart-storage";

export function OrderDone({
  slug,
  order,
  successPath,
  trackPath,
  onPay,
  onMore,
}: {
  slug: string;
  order: PlacedOrder;
  successPath: string;
  trackPath: string;
  onPay: () => void;
  onMore: () => void;
}) {
  const waiting = order.pay === "now";

  useEffect(() => {
    let stop = false;
    async function check() {
      try {
        const response = await fetch(`/api/orders?slug=${encodeURIComponent(slug)}&id=${encodeURIComponent(order.id)}`, { cache: "no-store" });
        if (!stop && response.status === 404) clearOrder(slug);
      } catch {
        /* Keep the local order if the check fails. */
      }
    }
    void check();
    const tick = window.setInterval(() => void check(), 4000);
    return () => {
      stop = true;
      window.clearInterval(tick);
    };
  }, [slug, order.id]);
  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-4 py-8">
        <BackToWebsite className="mb-3 inline-block text-sm font-medium text-neutral-600" />
        <p className="text-sm text-neutral-500">{order.tableLabel}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Order {order.id}</h1>
        <p className="mt-2 text-sm font-medium">
          {waiting
            ? "Waiting for payment"
            : order.tableLabel === "Delivery"
              ? "Unpaid · pay on delivery"
              : order.tableLabel === "Takeaway"
                ? "Unpaid · pay at pickup"
                : "Unpaid · pay at the table"}
        </p>
        <p className="mt-1 text-sm text-neutral-500">
          {waiting
            ? "The kitchen can start. This stays unpaid until staff confirm the UPI payment."
            : "The kitchen can start. Reception will settle the bill."}
        </p>
        <ul className="mt-6 space-y-2 text-sm">
          {order.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-3">
              <span>
                {line.qty} × {line.name}
              </span>
              <span>{formatRupee(line.price * line.qty)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex justify-between font-semibold">
          <span>Total</span>
          <span>{formatRupee(order.total)}</span>
        </p>
        <p className="mt-4 text-sm text-neutral-600">
          {order.name} · {order.phone}
          {order.email ? ` · ${order.email}` : ""}
          {order.note ? ` · ${order.note}` : ""}
        </p>
        {order.address ? <p className="mt-1 text-sm text-neutral-600">Deliver to {order.address}</p> : null}
        <div className="mt-8 space-y-3">
          <Link
            href={trackPath}
            className="flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
          >
            Track order
          </Link>
          {waiting ? (
            <button
              type="button"
              onClick={onPay}
              className="h-12 w-full rounded-full border border-neutral-300 bg-white text-sm font-semibold"
            >
              Pay with UPI
            </button>
          ) : null}
          <Link
            href={successPath}
            className="flex h-12 w-full items-center justify-center rounded-full border border-neutral-300 bg-white text-sm font-semibold"
          >
            Order confirmation
          </Link>
          <button
            type="button"
            onClick={onMore}
            className="h-12 w-full rounded-full border border-neutral-300 bg-white text-sm font-semibold"
          >
            More order
          </button>
        </div>
      </div>
    </div>
  );
}
