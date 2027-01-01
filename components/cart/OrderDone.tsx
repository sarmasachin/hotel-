"use client";

import { useEffect } from "react";
import Link from "next/link";
import { BackToWebsite } from "@/components/BackToWebsite";
import { formatRupee } from "@/lib/format-rupee";
import {
  clearOrder,
  paymentLabel,
  resolveKitchenStatus,
  writeOrder,
  type PlacedOrder,
} from "@/lib/cart-storage";
import {
  CopyOrderIdButton,
  estimatePrepLabel,
  formatPlacedTime,
  OrderMiniTimeline,
} from "@/components/cart/OrderDoneExtras";
import "@/app/[slug]/cafe-order.css";

export function OrderDone({
  slug,
  order,
  trackPath,
  onPay,
  onMore,
}: {
  slug: string;
  order: PlacedOrder;
  successPath?: string;
  trackPath: string;
  onPay: () => void;
  onMore: () => void;
}) {
  const waiting = order.pay === "now" && !order.paid && !order.cancelled && !order.refunded;
  const pay = paymentLabel(order);
  const statusTone = order.cancelled ? "is-bad" : order.paid ? "is-paid" : "";
  const channel: "dinein" | "takeaway" | "delivery" =
    order.channel || (order.tableLabel === "Delivery" ? "delivery" : order.tableLabel === "Takeaway" ? "takeaway" : "dinein");
  const kitchenStatus = resolveKitchenStatus(order);
  const placedAtLabel = formatPlacedTime(order.placedAt);
  const itemCount = order.lines.reduce((sum, l) => sum + l.qty, 0);

  useEffect(() => {
    let stop = false;
    async function check() {
      try {
        const response = await fetch(`/api/orders?slug=${encodeURIComponent(slug)}&id=${encodeURIComponent(order.id)}`, {
          cache: "no-store",
        });
        if (stop) return;
        if (response.status === 404) {
          clearOrder(slug);
          return;
        }
        if (!response.ok) return;
        const data = (await response.json()) as {
          ok?: boolean;
          order?: Partial<PlacedOrder>;
        };
        const live = data?.order;
        if (!live) return;
        const changed =
          (live.kitchen && live.kitchen !== order.kitchen) ||
          (typeof live.paid === "boolean" && live.paid !== order.paid) ||
          (typeof live.claim === "boolean" && live.claim !== order.claim) ||
          (typeof live.cancelled === "boolean" && live.cancelled !== order.cancelled) ||
          (typeof live.refunded === "boolean" && live.refunded !== order.refunded);
        if (changed) {
          writeOrder(slug, {
            ...order,
            kitchen: live.kitchen || order.kitchen,
            paid: typeof live.paid === "boolean" ? live.paid : order.paid,
            claim: typeof live.claim === "boolean" ? live.claim : order.claim,
            cancelled: typeof live.cancelled === "boolean" ? live.cancelled : order.cancelled,
            refunded: typeof live.refunded === "boolean" ? live.refunded : order.refunded,
          });
        }
      } catch {
        /* Keep local order state if polling fails. */
      }
    }
    void check();
    const tick = window.setInterval(() => void check(), 4000);
    return () => {
      stop = true;
      window.clearInterval(tick);
    };
  }, [slug, order]);

  return (
    <div className="cafe-order-root">
      <div className="mx-auto min-h-dvh w-full max-w-lg pb-12">
        <header className="cafe-order-hero">
          <div className="flex items-center justify-between gap-2 cafe-order-no-print">
            <BackToWebsite className="cafe-order-nav-pill" />
            <span className="cafe-order-mode-pill">{order.tableLabel}</span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#9b6a36]">
                {placedAtLabel ? `Placed at ${placedAtLabel}` : "Order confirmed"} · {estimatePrepLabel(order)}
              </p>
              <h1 className="cafe-order-title mt-1">Order {order.id}</h1>
            </div>
            <CopyOrderIdButton orderId={order.id} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={`cafe-order-status ${statusTone}`}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  order.cancelled ? "bg-[#9e2d20]" : order.paid ? "bg-[#1b5a3d]" : "bg-[#b07335]"
                }`}
                aria-hidden
              />
              {pay.badge}
            </span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#6b5642]">{pay.detail}</p>
        </header>

        <main className="space-y-4 px-4 pt-5">
          {!order.cancelled && !order.refunded ? (
            <section className="cafe-order-card cafe-order-no-print">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8a5c2a]">
                  Live kitchen status
                </p>
                <span className="text-[11px] font-semibold text-[#7c6a57]">Auto-updates every 4s</span>
              </div>
              <OrderMiniTimeline status={kitchenStatus} mode={channel} />
            </section>
          ) : null}

          <section className="cafe-order-receipt">
            <div className="cafe-order-receipt-head">
              <h2 className="cafe-order-receipt-title">Order receipt</h2>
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
              Track order <span aria-hidden>→</span>
            </Link>

            {waiting ? (
              <button type="button" onClick={onPay} className="cafe-order-btn cafe-order-btn-gold">
                Pay with UPI
              </button>
            ) : null}

            <button type="button" onClick={onMore} className="cafe-order-btn">
              More order
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
