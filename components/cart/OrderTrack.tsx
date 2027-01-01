"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BackToWebsite } from "@/components/BackToWebsite";
import { useRouter } from "next/navigation";
import {
  clearOrder,
  guestKitchenTimeline,
  kitchenStepIndex,
  orderOnTable,
  paymentLabel,
  readOrder,
  resolveKitchenStatus,
  writeOrder,
  type KitchenStatus,
  type PlacedOrder,
} from "@/lib/cart-storage";
import { useHydrated, usePlacedOrder } from "@/lib/use-guest-session";
import { formatRupee } from "@/lib/format-rupee";
import type { MenuRestaurant } from "@/lib/demo-menu";
import { GuestFeedbackForm } from "@/components/cart/GuestFeedbackForm";
import { GuestRunningBill } from "@/components/cart/GuestRunningBill";
import { GuestTableActions } from "@/components/menu/GuestTableActions";
import {
  CopyOrderIdButton,
  estimatePrepLabel,
  formatPlacedTime,
} from "@/components/cart/OrderDoneExtras";
import "@/app/[slug]/cafe-order.css";

export function OrderTrack({
  restaurant,
  menuPath,
  payPath,
  successPath,
}: {
  restaurant: MenuRestaurant;
  menuPath: string;
  payPath: string;
  successPath: string;
}) {
  const router = useRouter();
  const ready = useHydrated();
  const storedOrder = usePlacedOrder(restaurant.slug);
  const order = storedOrder && orderOnTable(storedOrder, restaurant) ? storedOrder : null;
  const orderCancelled = order?.cancelled === true;
  const [now, setNow] = useState(() => Date.now());
  const [pulse, setPulse] = useState(true);

  // Sync kitchen status from the staff board; fall back to local demo timing.
  useEffect(() => {
    let cancelled = false;

    async function syncKitchen() {
      const local = readOrder(restaurant.slug);
      if (!local) return;
      try {
        const response = await fetch(
          `/api/orders?slug=${encodeURIComponent(restaurant.slug)}&id=${encodeURIComponent(local.id)}`,
          { cache: "no-store" },
        );
        if (response.status === 404) {
          clearOrder(restaurant.slug);
          return;
        }
        if (response.ok) {
          const data = (await response.json()) as {
            ok?: boolean;
            order?: {
              kitchen?: KitchenStatus;
              claim?: boolean;
              paid?: boolean;
              cancelled?: boolean;
              refunded?: boolean;
              table?: string | null;
              tableLabel?: string;
              channel?: PlacedOrder["channel"];
              address?: string;
            };
          };
          if (data.ok && data.order) {
            writeOrder(restaurant.slug, {
              ...local,
              kitchen: data.order.kitchen || local.kitchen,
              claim: data.order.claim === true,
              paid: data.order.paid === true,
              cancelled: data.order.cancelled === true,
              refunded: data.order.refunded === true,
              table: data.order.table ?? local.table ?? null,
              tableLabel: data.order.tableLabel || local.tableLabel,
              channel: data.order.channel || local.channel,
              address: data.order.address || local.address,
            });
            if (!cancelled) setNow(Date.now());
            return;
          }
        }
      } catch {
        // Keep local order if the kitchen API is briefly unavailable.
      }
      if (!cancelled) setNow(Date.now());
    }

    const start = window.setTimeout(() => {
      void syncKitchen();
    }, 0);
    const tick = window.setInterval(() => {
      void syncKitchen();
    }, 4000);
    return () => {
      cancelled = true;
      window.clearTimeout(start);
      window.clearInterval(tick);
    };
  }, [restaurant.slug]);

  useEffect(() => {
    const flash = window.setInterval(() => setPulse((value) => !value), 1100);
    return () => window.clearInterval(flash);
  }, []);

  const status = useMemo(
    () => (order ? resolveKitchenStatus(order, now) : "received"),
    [order, now],
  );
  const step = kitchenStepIndex(status);
  const pay = order ? paymentLabel(order) : null;
  const elapsedLabel = order ? formatElapsed(now - order.placedAt) : "";

  if (!ready) {
    return (
      <div className="cafe-order-root">
        <div className="mx-auto min-h-dvh w-full max-w-lg px-4 py-8">
          <div className="h-32 animate-pulse rounded-3xl border border-[#e7dccb] bg-[#fffdf9]/70" />
          <div className="mt-4 h-36 animate-pulse rounded-3xl border border-[#e7dccb] bg-[#fffdf9]/70" />
        </div>
      </div>
    );
  }

  if (!order || !pay) {
    return (
      <div className="cafe-order-root">
        <div className="mx-auto min-h-dvh w-full max-w-lg pb-12">
          <header className="cafe-order-hero text-center">
            <div className="flex items-center justify-start">
              <BackToWebsite className="cafe-order-nav-pill" />
            </div>
            <div className="cafe-order-seal mx-auto mt-6" aria-hidden>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 7.5v5l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1 className="cafe-order-title mt-4">Nothing to track</h1>
            <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-[#6b5642]">
              Place an order from the menu, then open this page to follow live kitchen progress.
            </p>
          </header>
          <main className="px-4 pt-6">
            <Link href={menuPath} className="cafe-order-cta">
              Back to menu <span aria-hidden>→</span>
            </Link>
          </main>
        </div>
      </div>
    );
  }

  const delivery = order.channel === "delivery" || order.tableLabel === "Delivery";
  const timeline = guestKitchenTimeline(
    delivery ? "delivery" : order.tableLabel === "Takeaway" || order.channel === "takeaway" ? "takeaway" : false,
  );
  const current = timeline[step] ?? timeline[0];
  const waitingUpi = order.pay === "now" && !order.claim && !order.paid && !order.cancelled && !order.refunded;
  const done = status === "served";
  const progressStep = Math.min(3, Math.max(0, step));
  const itemCount = order.lines.reduce((sum, line) => sum + line.qty, 0);
  const placedAtLabel = formatPlacedTime(order.placedAt);
  const payTone = order.cancelled || order.refunded ? "is-bad" : order.paid ? "is-paid" : "";
  const nowTone = done ? "is-served" : status === "ready" ? "is-ready" : "";

  return (
    <div className="cafe-order-root">
      <div className="mx-auto min-h-dvh w-full max-w-lg pb-14">
        <header className="cafe-order-hero">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={successPath} className="cafe-order-nav-pill">
                <span aria-hidden>←</span> Order placed
              </Link>
              <BackToWebsite className="cafe-order-nav-pill" />
            </div>
            <span className="cafe-order-mode-pill shrink-0">{order.tableLabel}</span>
          </div>

          <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#9b6a36]">
                Order {order.id}
                {placedAtLabel ? ` · ${placedAtLabel}` : ""}
              </p>
              <h1 className="cafe-order-title mt-1">Track order</h1>
            </div>
            <CopyOrderIdButton orderId={order.id} />
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#6b5642]">
            Live kitchen status for <span className="font-semibold text-[#2d2118]">{restaurant.name}</span>.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!orderCancelled && !done ? (
              <span className="cafe-track-live-pill">
                <span className="cafe-track-live-dot" aria-hidden />
                Auto-updates · 4s
              </span>
            ) : null}
            <span className={`cafe-order-status ${payTone}`}>{estimatePrepLabel(order)}</span>
          </div>

          {orderCancelled ? (
            <p className="mt-4 rounded-2xl border border-[#ecc2ba] bg-[#fdf2f0] px-4 py-3 text-xs font-semibold text-[#9e2d20]">
              This order was cancelled by the restaurant.
            </p>
          ) : null}
        </header>

        <main className="space-y-4 px-4 pt-5">
          {orderCancelled ? null : (
            <>
              <section className={`cafe-track-now-card track-fade-up ${nowTone}`} aria-live="polite">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p
                      className={`text-[10.5px] font-extrabold uppercase tracking-[0.14em] ${
                        done ? "text-[#d4b078]" : status === "ready" ? "text-[#1b5a3d]" : "text-[#9b6a36]"
                      }`}
                    >
                      {done ? "Completed" : "Now"}
                    </p>
                    <h2
                      className={`mt-1 font-serif text-2xl font-bold leading-tight tracking-tight ${
                        done ? "text-[#fbf5ea]" : "text-[#1c140e]"
                      }`}
                    >
                      {current.title}
                    </h2>
                    <p
                      className={`mt-1.5 text-[13px] leading-relaxed ${
                        done ? "text-[#e5d8c5]" : "text-[#5b4837]"
                      }`}
                    >
                      {current.detail}
                    </p>
                  </div>
                  <StatusOrb status={status} pulse={pulse && !done} />
                </div>

                <div className="cafe-track-progress-track" aria-hidden>
                  <div className={`cafe-track-progress-fill is-step-${progressStep}`} />
                </div>

                <div
                  className={`mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-medium ${
                    done ? "text-[#d8c7ae]" : "text-[#7c6550]"
                  }`}
                >
                  <span>Placed {elapsedLabel}</span>
                  <span>{order.kitchen ? "Synced with kitchen board" : "Waiting for kitchen"}</span>
                </div>
              </section>

              <section className="cafe-order-card track-fade-up-delay-1">
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#efe5d7] pb-3">
                  <h2 className="font-serif text-[1.05rem] font-bold text-[#1f1712]">Kitchen journey</h2>
                  <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8a755e] tabular-nums">
                    Step {step + 1} of {timeline.length}
                  </span>
                </div>

                <ol className="space-y-0" aria-label="Kitchen progress">
                  {timeline.map((item, index) => {
                    const state = stepState(index, step);
                    return (
                      <li key={item.id} className="relative flex gap-3.5 pb-6 last:pb-0">
                        {index < timeline.length - 1 ? (
                          <span
                            aria-hidden
                            className={`cafe-track-line ${state === "done" ? "is-done" : ""}`}
                          />
                        ) : null}
                        <span
                          className={`cafe-track-dot ${state === "done" ? "is-done" : state === "current" ? "is-current" : ""}`}
                          aria-hidden
                        >
                          {state === "done" ? "✓" : index + 1}
                        </span>
                        <div className="min-w-0 pt-0.5">
                          <p
                            className={`flex flex-wrap items-center gap-2 text-[13.5px] font-bold ${
                              state === "upcoming" ? "text-[#9c8974]" : "text-[#1f1712]"
                            }`}
                          >
                            <span>{item.title}</span>
                            {state === "current" ? (
                              <span className="cafe-track-current-pill">Current</span>
                            ) : null}
                          </p>
                          <p
                            className={`mt-0.5 text-[12.5px] leading-relaxed ${
                              state === "upcoming" ? "text-[#a79580]" : "text-[#634f3d]"
                            }`}
                          >
                            {item.detail}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            </>
          )}

          <section className="cafe-order-card track-fade-up-delay-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-[1.05rem] font-bold text-[#1f1712]">Payment</h2>
              <span className={`cafe-order-status ${payTone}`}>{pay.badge}</span>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#5b4837]">{pay.detail}</p>
            {waitingUpi ? (
              <Link href={payPath} className="cafe-order-cta mt-4">
                Pay with UPI <span aria-hidden>→</span>
              </Link>
            ) : null}
          </section>

          <section className="cafe-order-receipt track-fade-up-delay-3">
            <div className="cafe-order-receipt-head">
              <h2 className="cafe-order-receipt-title">Your items</h2>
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
                <p className="mt-1.5 inline-flex rounded-lg bg-[#f2e8da] px-2.5 py-1 text-[11.5px] font-medium text-[#5e4324]">
                  Note: {order.note}
                </p>
              ) : null}
              {order.address ? <p className="mt-1">Deliver to {order.address}</p> : null}
            </div>
          </section>

          <GuestRunningBill slug={restaurant.slug} table={order.table || restaurant.table} orderId={order.id} />

          <p className="cafe-track-note">
            Need your bill on WhatsApp or Gmail? Please ask reception or the counter.
          </p>

          <GuestTableActions slug={restaurant.slug} table={restaurant.tableActive ? restaurant.table : null} />
          <GuestFeedbackForm slug={restaurant.slug} orderId={order.id} served={!orderCancelled && status === "served"} />

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                clearOrder(restaurant.slug);
                router.push(menuPath);
              }}
              className="cafe-order-cta"
            >
              Order more
            </button>
            <Link href={menuPath} className="cafe-order-btn">
              Back to menu
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}

function StatusOrb({ status, pulse }: { status: KitchenStatus; pulse: boolean }) {
  const pingColors: Record<KitchenStatus, string> = {
    received: "bg-amber-500/35",
    preparing: "bg-orange-500/35",
    ready: "bg-emerald-600/35",
    served: "bg-transparent",
  };
  return (
    <span className="cafe-track-orb-wrap" aria-hidden>
      {pulse ? (
        <span className={`absolute inset-1 rounded-full ${pingColors[status]} animate-ping`} />
      ) : null}
      <span className={`cafe-track-orb-core is-${status}`}>
        {status === "served" ? "✓" : null}
      </span>
    </span>
  );
}

function stepState(index: number, current: number): "done" | "current" | "upcoming" {
  if (index < current) return "done";
  if (index === current) return "current";
  return "upcoming";
}

function formatElapsed(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s ago`;
  const mins = Math.floor(totalSec / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m ago`;
}
