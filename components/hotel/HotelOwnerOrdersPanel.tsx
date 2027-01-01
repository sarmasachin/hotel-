"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { HoEmpty, HoNotice, HoPill } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import { HotelOwnerOrdersHero } from "@/components/hotel/HotelOwnerOrdersHero";
import { HotelOwnerOrdersBoard } from "@/components/hotel/HotelOwnerOrdersBoard";
import {
  HotelOwnerOrdersToolbar,
  type OrderSourceFilter,
  type OrderStageFilter,
} from "@/components/hotel/HotelOwnerOrdersToolbar";
import {
  exportOrdersCsv,
  matchesOrderPayFilter,
  printOrderKot,
  sortOrders,
  type OrderPayFilter,
  type OrderSort,
  type OrderViewMode,
} from "@/components/hotel/hotel-orders-utils";
import {
  formatOrderWhen,
  HotelOwnerOrderCard,
  orderSourceOf,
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

export function HotelOwnerOrdersPanel({ slug }: { slug: string }) {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [requests, setRequests] = useState<TableRequest[]>([]);
  const [hotelName, setHotelName] = useState("Hotel");
  const [gstin, setGstin] = useState("");
  const [filter, setFilter] = useState<OrderStageFilter>("active");
  const [sourceFilter, setSourceFilter] = useState<OrderSourceFilter>("all");
  const [payFilter, setPayFilter] = useState<OrderPayFilter>("all");
  const [sort, setSort] = useState<OrderSort>("oldest");
  const [viewMode, setViewMode] = useState<OrderViewMode>("list");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);

  const load = useCallback(async (showSpin = false) => {
    if (showSpin) setLoading(true);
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
    } finally {
      if (showSpin) setLoading(false);
    }
  }, [slug]);

  useEffect(() => startClientPoll(() => {
    setNow(Date.now());
    return load(false);
  }, 4000), [load]);

  const bySource = useMemo(() => {
    if (sourceFilter === "all") return orders;
    return orders.filter((order) => orderSourceOf(order) === sourceFilter);
  }, [orders, sourceFilter]);

  const matching = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = bySource.filter((order) => {
      if (!matchesOrderPayFilter(order, payFilter)) return false;
      if (!q) return true;
      const itemsText = order.lines.map((l) => l.name).join(" ");
      return [order.id, order.tableLabel, order.name, order.phone || "", order.note || "", itemsText]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    return sortOrders(list, sort);
  }, [bySource, payFilter, query, sort]);

  const visible = useMemo(() => matching.filter((o) => {
    if (filter === "active") return o.kitchen === "received" || o.kitchen === "preparing";
    if (filter === "ready") return o.kitchen === "ready";
    return o.kitchen === "served";
  }), [matching, filter]);

  const boardOrders = useMemo(() => matching.filter((o) => o.kitchen !== "served"), [matching]);
  const pager = usePagination(visible, 8, `${slug}:${filter}:${sourceFilter}:${payFilter}:${sort}:${query}`);

  const counts = useMemo(() => ({
    active: bySource.filter((o) => o.kitchen === "received" || o.kitchen === "preparing").length,
    ready: bySource.filter((o) => o.kitchen === "ready").length,
    served: bySource.filter((o) => o.kitchen === "served").length,
  }), [bySource]);

  const sourceCounts = useMemo(() => ({
    all: orders.length,
    room: orders.filter((o) => orderSourceOf(o) === "room").length,
    dinein: orders.filter((o) => orderSourceOf(o) === "dinein").length,
    takeaway: orders.filter((o) => orderSourceOf(o) === "takeaway").length,
    delivery: orders.filter((o) => orderSourceOf(o) === "delivery").length,
  }), [orders]);

  const visibleTotalValue = useMemo(() => visible.reduce((sum, o) => sum + (o.total || 0), 0), [visible]);
  const hasFilters = Boolean(query.trim() || sourceFilter !== "all" || payFilter !== "all");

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
      if (data.order) setOrders((c) => c.map((e) => (e.id === data.order!.id ? data.order! : e)));
      if (data.request) setRequests((c) => c.filter((r) => r.id !== data.request!.id));
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  const handlePrintKot = (order: ServiceOrder) => {
    if (!printOrderKot(hotelName, order)) setError("Couldn't open the KOT print view.");
    else showToast(`KOT #${order.id} opened for printing`);
  };

  const handleExport = () => {
    const scope = viewMode === "board" ? boardOrders : visible;
    if (scope.length === 0) return;
    exportOrdersCsv(scope, hotelName);
    showToast(`Exported ${scope.length} order${scope.length === 1 ? "" : "s"} to CSV`);
  };

  return (
    <div className="space-y-4">
      <HotelOwnerOrdersHero
        hotelName={hotelName}
        activeCount={counts.active}
        readyCount={counts.ready}
        servedCount={counts.served}
        totalValue={visibleTotalValue}
        requestsCount={requests.length}
        activeFilter={filter}
        loading={loading}
        canExport={(viewMode === "board" ? boardOrders : visible).length > 0}
        onFilter={(f) => { setFilter(f); setViewMode("list"); }}
        onRefresh={() => void load(true)}
        onExport={handleExport}
      />

      <HotelOwnerOrdersToolbar
        sourceFilter={sourceFilter}
        filter={filter}
        viewMode={viewMode}
        query={query}
        payFilter={payFilter}
        sort={sort}
        sourceCounts={sourceCounts}
        counts={counts}
        hasFilters={hasFilters}
        onSourceFilter={setSourceFilter}
        onFilter={setFilter}
        onViewMode={setViewMode}
        onQuery={setQuery}
        onPayFilter={setPayFilter}
        onSort={setSort}
        onReset={() => { setQuery(""); setSourceFilter("all"); setPayFilter("all"); setSort("oldest"); }}
      />

      {requests.length > 0 ? (
        <section className="ho-ord-req-card">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#13162b]">Open dining table requests ({requests.length})</h3>
            <HoPill tone="warn">Action needed</HoPill>
          </div>
          <ul className="mt-2.5 divide-y divide-amber-100">
            {requests.map((req) => (
              <li key={req.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-bold text-[#13162b]">
                    {req.tableLabel} · {req.kind === "bill" ? "Requested bill" : "Called waiter"}
                  </p>
                  <p className="text-xs text-[#64748b]">{formatOrderWhen(req.createdAt, now)}</p>
                </div>
                <button
                  type="button"
                  disabled={busyId === `req-${req.id}`}
                  onClick={() => void patchOrder({ action: "close_request", requestId: req.id }, `req-${req.id}`, "Couldn't close this table request.")}
                  className="h-9 rounded-full border border-amber-300 bg-white px-4 text-xs font-bold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                >
                  {busyId === `req-${req.id}` ? "Closing…" : "Mark done"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      {viewMode === "board" ? (
        <HotelOwnerOrdersBoard
          orders={boardOrders}
          now={now}
          busyId={busyId}
          onPatch={(b, k, f) => void patchOrder(b, k, f)}
          onPrintKot={handlePrintKot}
        />
      ) : visible.length === 0 ? (
        <HoEmpty title="No orders in this filter" detail="Switch status, source tabs, payment filter, or clear your search." />
      ) : (
        <>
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
                onPatch={(b, k, f) => void patchOrder(b, k, f)}
                onPrintKot={handlePrintKot}
              />
            ))}
          </ul>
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
        </>
      )}

      {toast ? (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[60] rounded-full bg-[#13162b] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_14px_32px_rgba(15,23,42,0.3)]">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
