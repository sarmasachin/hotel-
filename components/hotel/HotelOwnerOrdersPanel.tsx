"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { KitchenStatus } from "@/lib/cart-storage";
import { kitchenTimeline } from "@/lib/cart-storage";

type ServiceOrder = {
  id: string;
  tableLabel: string;
  kitchen: KitchenStatus;
  placedAt: number;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  name: string;
  note: string;
};

type Filter = "active" | "ready" | "served";

const NEXT: Partial<Record<KitchenStatus, KitchenStatus>> = {
  received: "preparing",
  preparing: "ready",
  ready: "served",
};

const LABEL: Partial<Record<KitchenStatus, string>> = {
  received: "Start preparing",
  preparing: "Mark ready",
  ready: "Mark served",
};

export function HotelOwnerOrdersPanel({ slug }: { slug: string }) {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [filter, setFilter] = useState<Filter>("active");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    const res = await fetch(`/api/room-service/orders?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = (await res.json()) as { ok?: boolean; error?: string; orders?: ServiceOrder[] };
    if (!res.ok || !data.ok) {
      setError(data.error || "Could not load orders.");
      return;
    }
    setOrders(data.orders || []);
    setError("");
  }, [slug]);

  useEffect(() => {
    void load();
    const tick = window.setInterval(() => {
      setNow(Date.now());
      void load();
    }, 4000);
    return () => window.clearInterval(tick);
  }, [load]);

  const visible = useMemo(() => {
    return orders.filter((order) => {
      if (filter === "active") return order.kitchen === "received" || order.kitchen === "preparing";
      if (filter === "ready") return order.kitchen === "ready";
      return order.kitchen === "served";
    });
  }, [orders, filter]);

  const counts = useMemo(
    () => ({
      active: orders.filter((o) => o.kitchen === "received" || o.kitchen === "preparing").length,
      ready: orders.filter((o) => o.kitchen === "ready").length,
      served: orders.filter((o) => o.kitchen === "served").length,
    }),
    [orders],
  );

  async function advance(order: ServiceOrder) {
    const next = NEXT[order.kitchen];
    if (!next || busyId) return;
    setBusyId(order.id);
    try {
      const response = await fetch("/api/room-service/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, id: order.id, kitchen: next }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; order?: ServiceOrder };
      if (!response.ok || !data.ok || !data.order) {
        setError(data.error || "Could not update order.");
      } else {
        setOrders((current) => current.map((e) => (e.id === data.order!.id ? data.order! : e)));
        setError("");
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <section className="ha-surface px-5 py-5 sm:px-6">
        <h2 className="ha-display text-2xl tracking-tight">Room service orders</h2>
        <p className="mt-1 text-sm text-[color:var(--ha-muted)]">Charged to room. Advance kitchen status here.</p>
        <div className="mt-4 grid grid-cols-3 gap-2" role="tablist">
          {(
            [
              ["active", "Active", counts.active],
              ["ready", "Ready", counts.ready],
              ["served", "Served", counts.served],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              onClick={() => setFilter(id)}
              className={`rounded-2xl px-3 py-3 text-sm font-semibold ${
                filter === id ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white"
              }`}
            >
              {label}
              <span className={`mt-1 block text-xs ${filter === id ? "text-neutral-300" : "text-neutral-500"}`}>
                {count}
              </span>
            </button>
          ))}
        </div>
      </section>

      {error ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}

      {visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-neutral-300 bg-white px-5 py-12 text-center text-sm text-neutral-600">
          No orders in this filter.
        </div>
      ) : (
        <ul className="space-y-4">
          {visible.map((order) => {
            const next = NEXT[order.kitchen];
            const step = kitchenTimeline.find((e) => e.id === order.kitchen);
            const ageMin = Math.max(0, Math.floor((now - order.placedAt) / 60000));
            return (
              <li key={order.id} className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold">{order.id}</p>
                    <p className="mt-1 text-sm text-neutral-600">
                      {order.tableLabel} · {ageMin} min ago
                    </p>
                  </div>
                  <span className="rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold">
                    {step?.title || order.kitchen}
                  </span>
                </div>
                <ul className="mt-3 space-y-1 text-sm">
                  {order.lines.map((line) => (
                    <li key={line.id} className="flex justify-between gap-3">
                      <span>
                        {line.qty} × {line.name}
                      </span>
                      <span className="text-neutral-600">{formatHotelRupee(line.price * line.qty)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
                  <p className="text-sm font-semibold">{formatHotelRupee(order.total)} · room charge</p>
                  {next ? (
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void advance(order)}
                      className="h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {busyId === order.id ? "Updating…" : LABEL[order.kitchen]}
                    </button>
                  ) : (
                    <p className="text-sm font-medium text-emerald-700">Delivered</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
