"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { KitchenStatus } from "@/lib/cart-storage";
import { ownerStatusLabel } from "@/lib/owner-status";
import { playOrderChime, unlockOrderChime } from "@/lib/order-chime";
import { startClientPoll } from "@/lib/client-poll";
import { printKitchenKot } from "@/lib/kitchen-kot";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type KitchenOrder = {
  id: string;
  tableLabel: string;
  pay: "later" | "now";
  claim: boolean;
  paid: boolean;
  refunded?: boolean;
  kitchen: KitchenStatus;
  cancelled?: boolean;
  placedAt: number;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  name: string;
  note: string;
  channel?: string;
  address?: string;
};

const NEXT: Partial<Record<KitchenStatus, KitchenStatus>> = {
  received: "preparing",
  preparing: "ready",
  ready: "served",
};

const ACTION: Partial<Record<KitchenStatus, string>> = {
  received: "Start preparing",
  preparing: "Mark ready",
  ready: "Mark served",
};

export function OwnerKitchenPanel({
  slug,
  restaurantName,
  onChanged,
}: {
  slug: string;
  restaurantName: string;
  onChanged: () => void;
}) {
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [filter, setFilter] = useState<"active" | "ready" | "served">("active");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [soundOn, setSoundOn] = useState(false);
  const seenRef = useState(() => new Set<string>())[0];

  const load = useCallback(async () => {
    const response = await fetch(`/api/kitchen/orders?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await safeReadJson<{ orders?: KitchenOrder[] }>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load kitchen orders."));
      return;
    }
    const nextOrders = data.orders || [];
    const fresh = nextOrders.filter((order) => !order.cancelled && !order.refunded && order.kitchen === "received" && !seenRef.has(order.id));
    if (seenRef.size > 0 && fresh.length > 0) playOrderChime();
    for (const order of nextOrders) seenRef.add(order.id);
    setOrders(nextOrders);
    setError("");
  }, [seenRef, slug]);

  useEffect(() => startClientPoll(() => {
    setNow(Date.now());
    return load();
  }, 4000), [load]);

  const visible = useMemo(() => {
    return orders.filter((order) => {
      if (order.cancelled) return false;
      if (filter === "active") return !order.refunded && (order.kitchen === "received" || order.kitchen === "preparing");
      if (filter === "ready") return !order.refunded && order.kitchen === "ready";
      return order.kitchen === "served" || order.refunded === true;
    });
  }, [orders, filter]);

  const counts = {
    active: orders.filter((order) => !order.cancelled && !order.refunded && (order.kitchen === "received" || order.kitchen === "preparing")).length,
    ready: orders.filter((order) => !order.cancelled && !order.refunded && order.kitchen === "ready").length,
    served: orders.filter((order) => !order.cancelled && (order.kitchen === "served" || order.refunded === true)).length,
  };

  async function advance(order: KitchenOrder) {
    const next = NEXT[order.kitchen];
    if (!next || busyId) return;
    setBusyId(order.id);
    try {
      const response = await fetch("/api/kitchen/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, id: order.id, kitchen: next }),
      });
      const data = await safeReadJson<{ order?: KitchenOrder }>(response);
      if (!response.ok || !data?.ok || !data.order) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update order."));
      } else {
        setOrders((current) => current.map((entry) => (entry.id === data.order!.id ? data.order! : entry)));
        setError("");
        onChanged();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Kitchen</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Update order status here. This stays inside the owner dashboard.</p>
      <button
        type="button"
        onClick={() => {
          unlockOrderChime();
          setSoundOn(true);
        }}
        className="mt-3 rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold"
      >
        {soundOn ? "New order sound on" : "Turn on new order sound"}
      </button>
      <div className="mt-4 grid grid-cols-3 gap-2">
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
            onClick={() => setFilter(id)}
            className={`rounded-xl px-3 py-2 text-sm font-semibold ${
              filter === id ? "bg-[#7c5cfc] text-white" : "bg-[#f4f6fb] text-[#5d6578]"
            }`}
          >
            {label} · {count}
          </button>
        ))}
      </div>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-4 space-y-3">
        {visible.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#8b93a7]">No orders in this filter.</p>
        ) : (
          visible.map((order) => {
            const next = NEXT[order.kitchen];
            return (
              <article key={order.id} className="rounded-2xl border border-[#eceef5] px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">#{order.id}</p>
                    <p className="text-sm text-[#8b93a7]">
                      {order.tableLabel} · {order.name} · {formatElapsed(now - order.placedAt)}
                      {order.address ? <span className="mt-1 block">Deliver to {order.address}</span> : null}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#f4f1ff] px-2.5 py-1 text-xs font-semibold text-[#7c5cfc]">
                    {order.refunded ? "Refunded" : ownerStatusLabel(order.kitchen)}
                  </span>
                </div>
                <ul className="mt-3 space-y-1 text-sm">
                  {order.lines.map((line) => (
                    <li key={line.id} className="flex justify-between gap-3">
                      <span>
                        {line.qty} × {line.name}
                      </span>
                      <span>{formatRupee(line.price * line.qty)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#eceef5] pt-3">
                  <p className="text-sm font-semibold">{formatRupee(order.total)}</p>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => printKitchenKot(restaurantName, order)}
                      className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold"
                    >
                      Print KOT
                    </button>
                    {order.refunded ? (
                      <p className="text-sm font-semibold text-red-600">Refunded</p>
                    ) : next ? (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void advance(order)}
                        className="rounded-full bg-[#7c5cfc] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                      >
                        {busyId === order.id
                          ? "Updating…"
                          : (order.channel === "delivery" || order.tableLabel === "Delivery") && order.kitchen === "ready"
                            ? "Mark delivered"
                            : ACTION[order.kitchen]}
                      </button>
                    ) : (
                      <p className="text-sm text-[#8b93a7]">
                        {order.channel === "delivery" || order.tableLabel === "Delivery" ? "Delivered" : "Served"}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}

function formatElapsed(ms: number) {
  const mins = Math.max(0, Math.floor(ms / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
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
