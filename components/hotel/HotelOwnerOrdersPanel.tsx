"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { HoEmpty, HoNotice, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import {
  formatOrderWhen,
  HotelOwnerOrderCard,
  orderSourceOf,
  type OrderSource,
  type ServiceOrder,
} from "@/components/hotel/HotelOwnerOrderCard";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type TableRequest = {
  id: string;
  table: string;
  tableLabel: string;
  kind: "waiter" | "bill";
  createdAt: number;
};

type Filter = "active" | "ready" | "served";
type SourceFilter = "all" | OrderSource;

export function HotelOwnerOrdersPanel({ slug }: { slug: string }) {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [requests, setRequests] = useState<TableRequest[]>([]);
  const [hotelName, setHotelName] = useState("Hotel");
  const [gstin, setGstin] = useState("");
  const [filter, setFilter] = useState<Filter>("active");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/room-service/orders?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ orders?: ServiceOrder[]; serviceRequests?: TableRequest[]; hotelName?: string; gstin?: string }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't load orders right now. Please refresh."));
        return;
      }
      setOrders(data.orders || []);
      setRequests(data.serviceRequests || []);
      if (data.hotelName) setHotelName(data.hotelName);
      setGstin(data.gstin || "");
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load orders right now. Please check your connection."));
    }
  }, [slug]);

  useEffect(() => startClientPoll(() => {
    setNow(Date.now());
    return load();
  }, 4000), [load]);

  const bySource = useMemo(() => {
    if (sourceFilter === "all") return orders;
    return orders.filter((order) => orderSourceOf(order) === sourceFilter);
  }, [orders, sourceFilter]);

  const visible = useMemo(() => {
    return bySource.filter((order) => {
      if (filter === "active") return order.kitchen === "received" || order.kitchen === "preparing";
      if (filter === "ready") return order.kitchen === "ready";
      return order.kitchen === "served";
    });
  }, [bySource, filter]);
  const pager = usePagination(visible, 8, `${slug}:${filter}:${sourceFilter}`);

  const counts = useMemo(
    () => ({
      active: bySource.filter((o) => o.kitchen === "received" || o.kitchen === "preparing").length,
      ready: bySource.filter((o) => o.kitchen === "ready").length,
      served: bySource.filter((o) => o.kitchen === "served").length,
    }),
    [bySource],
  );

  const sourceCounts = useMemo(
    () => ({
      all: orders.length,
      room: orders.filter((o) => orderSourceOf(o) === "room").length,
      dinein: orders.filter((o) => orderSourceOf(o) === "dinein").length,
      takeaway: orders.filter((o) => orderSourceOf(o) === "takeaway").length,
      delivery: orders.filter((o) => orderSourceOf(o) === "delivery").length,
    }),
    [orders],
  );

  async function patchOrder(body: Record<string, unknown>, busyKey: string, fallbackError: string) {
    if (busyId) return;
    setBusyId(busyKey);
    try {
      const response = await fetch("/api/room-service/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, ...body }),
      });
      const data = await safeReadJson<{ order?: ServiceOrder; request?: TableRequest }>(response);
      if (!response.ok || !data?.ok) {
        setError(responseError(response, data, fallbackError));
        return;
      }
      if (data.order) {
        setOrders((current) => current.map((e) => (e.id === data.order!.id ? data.order! : e)));
      }
      if (data.request) {
        setRequests((current) => current.filter((req) => req.id !== data.request!.id));
      }
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Kitchen & Dining"
        title="Orders & table requests"
        detail="Live room service, dining table, takeaway, and delivery orders in one board."
      >
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Order source filter">
          {(
            [
              ["all", "All", sourceCounts.all],
              ["room", "Room service", sourceCounts.room],
              ["dinein", "Dining tables", sourceCounts.dinein],
              ["takeaway", "Takeaway", sourceCounts.takeaway],
              ["delivery", "Delivery", sourceCounts.delivery],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSourceFilter(id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                sourceFilter === id
                  ? "bg-[#13162b] text-white"
                  : "border border-[#e2e7f1] bg-white text-[#475569] hover:bg-[#f4f6fb]"
              }`}
            >
              {label} · {count}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2" role="tablist">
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

      {requests.length > 0 ? (
        <section className="ho-card px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#13162b]">Open dining table requests ({requests.length})</h3>
            <HoPill tone="warn">Action needed</HoPill>
          </div>
          <ul className="mt-3 divide-y divide-[#eef1f7]">
            {requests.map((req) => (
              <li key={req.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-semibold text-[#13162b]">
                    {req.tableLabel} · {req.kind === "bill" ? "Requested bill" : "Called waiter"}
                  </p>
                  <p className="text-xs text-[#64748b]">{formatOrderWhen(req.createdAt, now)}</p>
                </div>
                <button
                  type="button"
                  disabled={busyId === `req-${req.id}`}
                  onClick={() => void patchOrder({ action: "close_request", requestId: req.id }, `req-${req.id}`, "Couldn't close this table request.")}
                  className="ho-btn-ghost"
                >
                  {busyId === `req-${req.id}` ? "Closing…" : "Mark done"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      {visible.length === 0 ? (
        <HoEmpty title="No orders in this filter" detail="Switch status or source tabs to review other room-service and restaurant orders." />
      ) : (
        <ul className="space-y-4">
          {pager.paged.map((order) => (
            <HotelOwnerOrderCard
              key={order.id}
              slug={slug}
              hotelName={hotelName}
              gstin={gstin}
              order={order}
              now={now}
              busy={busyId === order.id}
              onPatch={(body, busyKey, fallbackError) => void patchOrder(body, busyKey, fallbackError)}
            />
          ))}
        </ul>
      )}
      {visible.length > 0 ? (
        <HoPagination
          page={pager.page}
          pageSize={pager.pageSize}
          total={pager.total}
          totalPages={pager.totalPages}
          pageSizeOptions={[8, 16, 24]}
          onPage={pager.setPage}
          onPageSize={pager.setPageSize}
          itemLabel="orders"
        />
      ) : null}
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
