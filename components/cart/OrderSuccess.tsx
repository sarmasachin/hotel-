"use client";

import Link from "next/link";
import { BackToWebsite } from "@/components/BackToWebsite";
import { useRouter } from "next/navigation";
import { clearOrder, orderOnTable, paymentLabel } from "@/lib/cart-storage";
import { useHydrated, usePlacedOrder } from "@/lib/use-guest-session";
import { formatRupee } from "@/lib/format-rupee";
import type { MenuRestaurant } from "@/lib/demo-menu";
import {
  CopyOrderIdButton,
  estimatePrepLabel,
  formatPlacedTime,
  ShareReceiptButton,
} from "@/components/cart/OrderDoneExtras";
import "@/app/[slug]/cafe-order.css";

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

  if (!ready) return <div className="cafe-order-root" />;

  if (!order) {
    return (
      <div className="cafe-order-root">
        <div className="mx-auto w-full max-w-lg px-4 py-14">
          <div className="cafe-order-card text-center py-10">
            <BackToWebsite className="cafe-order-nav-pill mb-5" />
            <h1 className="cafe-order-title text-2xl">No order yet</h1>
            <p className="mt-2 text-xs text-[#7c6a57]">Place an order from the menu first to view your receipt.</p>
            <Link href={menuPath} className="cafe-order-cta mt-6">
              Back to menu <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const waiting = order.pay === "now" && !order.claim && !order.paid && !order.cancelled && !order.refunded;
  const pay = paymentLabel(order);
  const statusTone = order.cancelled ? "is-bad" : order.paid ? "is-paid" : "";
  const placedAtLabel = formatPlacedTime(order.placedAt);
  const itemCount = order.lines.reduce((sum, l) => sum + l.qty, 0);

  return (
    <div className="cafe-order-root">
      <div className="mx-auto min-h-dvh w-full max-w-lg pb-12">
        <header className="cafe-order-hero text-center">
          <div className="flex items-center justify-between gap-2 cafe-order-no-print">
            <BackToWebsite className="cafe-order-nav-pill" />
            <span className="cafe-order-mode-pill">{order.tableLabel}</span>
          </div>

          <div className={`cafe-order-seal mx-auto mt-5 ${order.cancelled ? "is-cancelled" : ""}`}>
            <CheckIcon cancelled={order.cancelled} />
          </div>

          <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-[#9b6a36]">
            {placedAtLabel ? `Placed at ${placedAtLabel}` : restaurant.name} · {estimatePrepLabel(order)}
          </p>
          <h1 className="cafe-order-title mt-1">{order.cancelled ? "Order cancelled" : "Order placed"}</h1>
          <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-[#6b5642]">{pay.detail}</p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <span className="font-serif text-3xl font-bold tracking-tight text-[#1c140e] tabular-nums">
              {order.id}
            </span>
            <CopyOrderIdButton orderId={order.id} />
          </div>

          <p className="mt-3">
            <span className={`cafe-order-status ${statusTone}`}>{pay.badge}</span>
          </p>
        </header>

        <main className="space-y-4 px-4 pt-5">
          <section className="cafe-order-receipt">
            <div className="cafe-order-receipt-head">
              <h2 className="cafe-order-receipt-title">Digital receipt</h2>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8a755e] tabular-nums">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </span>
            </div>

            <ul className="mt-3 space-y-2.5 text-[13.5px]">
              {order.lines.map((line) => (
                <li key={line.id} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 font-medium text-[#2d2118]">
                    <span className="mr-1.5 inline-flex min-w-[22px] justify-center rounded-md bg-[#f2e8da] px-1.5 py-0.5 text-[11px] font-extrabold text-[#6b4d2a] tabular-nums">
                      {line.qty}×
                    </span>
                    {line.name}
                  </span>
                  <span className="shrink-0 font-semibold text-[#1f1712] tabular-nums">
                    {formatRupee(line.price * line.qty)}
                  </span>
                </li>
              ))}
            </ul>

            <p className="cafe-order-receipt-total">
              <span>Total</span>
              <span>{formatRupee(order.total)}</span>
            </p>

            <div className="cafe-order-meta">
              <p className="font-semibold text-[#2d2118]">
                {order.name} · <span className="tabular-nums">{order.phone}</span>
              </p>
              {order.email ? <p>{order.email}</p> : null}
              {order.note ? (
                <p className="mt-1 inline-flex rounded-lg bg-[#f2e8da] px-2.5 py-1 text-[11.5px] font-medium text-[#5e4324]">
                  Note: {order.note}
                </p>
              ) : null}
              {order.address ? <p className="mt-1">Deliver to {order.address}</p> : null}
            </div>
          </section>

          <div className="space-y-2.5 pt-1 cafe-order-no-print">
            <Link href={trackPath} className="cafe-order-cta">
              Track this order <span aria-hidden>→</span>
            </Link>

            {waiting ? (
              <Link href={payPath} className="cafe-order-btn cafe-order-btn-gold">
                Pay with UPI
              </Link>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5">
              <ShareReceiptButton order={order} />
              <button type="button" onClick={() => window.print()} className="cafe-order-btn">
                Print receipt
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                clearOrder(restaurant.slug);
                router.push(menuPath);
              }}
              className="cafe-order-btn"
            >
              More order
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}

function CheckIcon({ cancelled }: { cancelled?: boolean }) {
  if (cancelled) {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M7 7l10 10M17 7 7 17" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M6 14.5 11.5 20 22 8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
