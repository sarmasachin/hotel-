"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  clearOrder,
  kitchenStepIndex,
  kitchenTimeline,
  paymentLabel,
  readOrder,
  resolveKitchenStatus,
  writeOrder,
  type KitchenStatus,
  type PlacedOrder,
} from "@/lib/cart-storage";
import { formatRupee, type MenuRestaurant } from "@/lib/demo-menu";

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
  const [ready, setReady] = useState(false);
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [pulse, setPulse] = useState(true);

  useEffect(() => {
    setOrder(readOrder(restaurant.slug));
    setReady(true);
  }, [restaurant.slug]);

  // Sync kitchen status from the staff board; fall back to local demo timing.
  useEffect(() => {
    let cancelled = false;

    async function syncKitchen() {
      const local = readOrder(restaurant.slug);
      if (!local) {
        if (!cancelled) setOrder(null);
        return;
      }
      setNow(Date.now());
      try {
        const response = await fetch(
          `/api/orders?slug=${encodeURIComponent(restaurant.slug)}&id=${encodeURIComponent(local.id)}`,
          { cache: "no-store" },
        );
        if (response.ok) {
          const data = (await response.json()) as {
            ok?: boolean;
            order?: { kitchen?: KitchenStatus; claim?: boolean; paid?: boolean };
          };
          if (data.ok && data.order) {
            const next: PlacedOrder = {
              ...local,
              kitchen: data.order.kitchen || local.kitchen,
              claim: data.order.claim === true,
              paid: data.order.paid === true,
            };
            writeOrder(restaurant.slug, next);
            if (!cancelled) setOrder(next);
            return;
          }
        }
      } catch {
        // Keep local order if the kitchen API is briefly unavailable.
      }
      if (!cancelled) setOrder(local);
    }

    void syncKitchen();
    const tick = window.setInterval(() => {
      void syncKitchen();
    }, 4000);
    return () => {
      cancelled = true;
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

  if (!ready) return <div className="min-h-dvh bg-white" />;

  if (!order || !pay) {
    return (
      <div className="min-h-dvh bg-white text-neutral-900">
        <div className="mx-auto w-full max-w-md px-6 py-16 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Nothing to track</h1>
          <p className="mt-2 text-sm leading-6 text-neutral-600">
            Place an order from the menu, then open this page to follow kitchen progress.
          </p>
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

  const current = kitchenTimeline[step] ?? kitchenTimeline[0];
  const waitingUpi = order.pay === "now" && !order.claim && !order.paid;
  const done = status === "served";

  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-5 pb-12 pt-5">
        <div className="flex items-center justify-between gap-3">
          <Link href={successPath} className="text-sm font-medium text-neutral-600">
            ← Order placed
          </Link>
          <p className="text-sm text-neutral-500">{order.tableLabel}</p>
        </div>

        <header className="mt-6">
          <p className="text-sm text-neutral-500">Order {order.id}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Track order</h1>
          <p className="mt-2 text-sm leading-6 text-neutral-600">
            Live kitchen status for {restaurant.name}. This view refreshes on its own.
          </p>
        </header>

        <section
          className="track-fade-up mt-6 rounded-3xl border border-neutral-200 bg-neutral-50 px-5 py-5"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">
                Now
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight">{current.title}</h2>
              <p className="mt-1 text-sm leading-6 text-neutral-600">{current.detail}</p>
            </div>
            <StatusOrb status={status} pulse={pulse && !done} />
          </div>
          <p className="mt-4 text-sm text-neutral-500">
            Placed {elapsedLabel}
            {order.kitchen ? " · kitchen board" : " · waiting for kitchen"}
          </p>
        </section>

        <ol className="track-fade-up-delay-1 mt-8 space-y-0" aria-label="Kitchen progress">
          {kitchenTimeline.map((item, index) => {
            const state = stepState(index, step);
            return (
              <li key={item.id} className="relative flex gap-4 pb-7 last:pb-0">
                {index < kitchenTimeline.length - 1 ? (
                  <span
                    aria-hidden
                    className={`absolute left-[15px] top-8 h-[calc(100%-1.25rem)] w-px ${
                      state === "done" ? "bg-neutral-900" : "bg-neutral-200"
                    }`}
                  />
                ) : null}
                <span
                  className={`relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold ${dotClass(state)}`}
                  aria-hidden
                >
                  {state === "done" ? "✓" : index + 1}
                </span>
                <div className="min-w-0 pt-0.5">
                  <p
                    className={`text-sm font-semibold ${
                      state === "upcoming" ? "text-neutral-400" : "text-neutral-900"
                    }`}
                  >
                    {item.title}
                    {state === "current" ? (
                      <span className="ml-2 inline-flex rounded-full bg-neutral-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                        Current
                      </span>
                    ) : null}
                  </p>
                  <p
                    className={`mt-0.5 text-sm leading-5 ${
                      state === "upcoming" ? "text-neutral-400" : "text-neutral-600"
                    }`}
                  >
                    {item.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        <section className="track-fade-up-delay-2 mt-2 rounded-3xl border border-neutral-200 px-5 py-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Payment</h2>
            <span className="inline-flex rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold">
              {pay.badge}
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-neutral-600">{pay.detail}</p>
          {waitingUpi ? (
            <Link
              href={payPath}
              className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
            >
              Pay with UPI
            </Link>
          ) : null}
        </section>

        <section className="track-fade-up-delay-3 mt-4 rounded-3xl border border-neutral-200 px-5 py-5">
          <h2 className="text-sm font-semibold">Your items</h2>
          <ul className="mt-3 space-y-3 text-sm">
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
            {order.note ? ` · Note: ${order.note}` : ""}
          </p>
        </section>

        <div className="mt-8 space-y-3">
          <button
            type="button"
            onClick={() => {
              clearOrder(restaurant.slug);
              setOrder(null);
              router.push(menuPath);
            }}
            className="h-12 w-full rounded-full border border-neutral-300 bg-white text-sm font-semibold"
          >
            Order more
          </button>
          <Link
            href={menuPath}
            className="flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-neutral-600"
          >
            Back to menu
          </Link>
        </div>
      </div>
    </div>
  );
}

function StatusOrb({ status, pulse }: { status: KitchenStatus; pulse: boolean }) {
  const colors: Record<KitchenStatus, string> = {
    received: "bg-amber-500",
    preparing: "bg-orange-500",
    ready: "bg-emerald-600",
    served: "bg-neutral-900",
  };
  return (
    <span className="relative mt-1 flex h-11 w-11 shrink-0 items-center justify-center" aria-hidden>
      {pulse ? (
        <span className={`absolute inset-0 rounded-full opacity-30 ${colors[status]} animate-ping`} />
      ) : null}
      <span className={`relative h-3.5 w-3.5 rounded-full ${colors[status]}`} />
    </span>
  );
}

function stepState(index: number, current: number): "done" | "current" | "upcoming" {
  if (index < current) return "done";
  if (index === current) return "current";
  return "upcoming";
}

function dotClass(state: "done" | "current" | "upcoming") {
  if (state === "done") return "border-neutral-900 bg-neutral-900 text-white";
  if (state === "current") return "border-neutral-900 bg-white text-neutral-900";
  return "border-neutral-200 bg-white text-neutral-400";
}

function formatElapsed(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s ago`;
  const mins = Math.floor(totalSec / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m ago`;
}
