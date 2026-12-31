"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { KitchenStatus } from "@/lib/cart-storage";
import { kitchenTimeline } from "@/lib/cart-storage";
import { startClientPoll } from "@/lib/client-poll";
import { HoEmpty, HoNotice, HoPageHead, HoPill, orderTone } from "@/components/hotel/HotelOwnerUi";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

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
    try {
      const res = await fetch(`/api/room-service/orders?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ orders?: ServiceOrder[] }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't load orders right now. Please refresh."));
        return;
      }
      setOrders(data.orders || []);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load orders right now. Please check your connection."));
    }
  }, [slug]);

  useEffect(() => startClientPoll(() => {
    setNow(Date.now());
    return load();
  }, 4000), [load]);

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
      const data = await safeReadJson<{ order?: ServiceOrder }>(response);
      if (!response.ok || !data?.ok || !data.order) {
        setError(responseError(response, data, "Couldn't update the order status. Please try again."));
      } else {
        setOrders((current) => current.map((e) => (e.id === data.order!.id ? data.order! : e)));
        setError("");
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Kitchen"
        title="Room service orders"
        detail="Charged to the guest stay. Advance kitchen status from this board."
      >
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
                filter === id ? "bg-[#7c5cfc] text-white shadow-[0_8px_18px_rgba(124,92,252,0.22)]" : "border border-[#eceef5] bg-white"
              }`}
            >
              {label}
              <span className={`mt-1 block text-xs ${filter === id ? "text-white/70" : "text-[#8b93a7]"}`}>{count}</span>
            </button>
          ))}
        </div>
      </HoPageHead>

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      {visible.length === 0 ? (
        <HoEmpty title="No orders in this filter" detail="Switch Active, Ready, or Served to review other room-service tickets." />
      ) : (
        <ul className="space-y-4">
          {visible.map((order) => {
            const next = NEXT[order.kitchen];
            const step = kitchenTimeline.find((e) => e.id === order.kitchen);
            return (
              <li key={order.id} className="ho-card px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold tracking-tight">#{order.id}</p>
                    <p className="mt-1 text-sm text-[#8b93a7]">
                      {order.tableLabel} · {formatOrderWhen(order.placedAt, now)}
                    </p>
                  </div>
                  <HoPill tone={orderTone(order.kitchen)}>{step?.title || order.kitchen}</HoPill>
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="ho-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Qty</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.lines.map((line) => (
                        <tr key={line.id}>
                          <td className="font-semibold">{line.name}</td>
                          <td>{line.qty}</td>
                          <td className="font-semibold">{formatHotelRupee(line.price * line.qty)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eceef5] pt-4">
                  <p className="text-sm font-semibold">{formatHotelRupee(order.total)} · room charge</p>
                  {next ? (
                    <button type="button" disabled={busyId === order.id} onClick={() => void advance(order)} className="ho-btn">
                      {busyId === order.id ? "Updating…" : LABEL[order.kitchen]}
                    </button>
                  ) : (
                    <HoPill tone="ok">Delivered</HoPill>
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

function formatOrderWhen(placedAt: number, now: number) {
  const ageMin = Math.max(0, Math.floor((now - placedAt) / 60000));
  const when = new Date(placedAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  if (ageMin < 60) return `${when} · ${ageMin} min ago`;
  return when;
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
