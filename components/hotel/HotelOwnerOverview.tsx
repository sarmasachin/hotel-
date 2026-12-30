"use client";

import { useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import { SalesLineChart, StatusDonut } from "@/components/owner/OwnerCharts";
import { HoKpi, HoPill, orderTone } from "@/components/hotel/HotelOwnerUi";
import type { HotelOwnerAnalytics } from "@/lib/hotel-owner-analytics";

type Summary = {
  hotel: { name: string; reception: string };
  rooms: {
    total: number;
    active: number;
    ended: number;
    dirty: number;
    cleaning: number;
    ready: number;
    vacant?: number;
    occupancyPercent?: number;
    checkInsToday?: number;
    checkOutsToday?: number;
  };
  orders: {
    open: number;
    received: number;
    preparing: number;
    ready: number;
    todayCount: number;
    todaySalesLabel: string;
    topItems: { name: string; qty: number }[];
  };
  folio?: {
    settledTodayCount: number;
    settledTodayLabel: string;
    openRemainingLabel: string;
  };
  analytics?: HotelOwnerAnalytics;
};

type SalesRange = "today" | "week" | "month";

function changeText(current: number, previous: number) {
  if (previous === 0 && current === 0) return "0% vs yesterday";
  if (previous === 0) return "New vs yesterday";
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? "↑" : "↓";
  return `${sign} ${Math.abs(pct).toFixed(1)}% vs yesterday`;
}

function statusLabel(status: string) {
  if (status === "received") return "Pending";
  if (status === "preparing") return "Preparing";
  if (status === "ready") return "Ready";
  if (status === "served") return "Served";
  return status;
}

export function HotelOwnerOverview({
  summary,
  onGoStays,
  onGoRooms,
  onGoOrders,
  onGoReports,
}: {
  summary: Summary;
  onGoStays: () => void;
  onGoRooms: () => void;
  onGoOrders: () => void;
  onGoReports?: () => void;
}) {
  const [range, setRange] = useState<SalesRange>("week");
  const vacant = summary.rooms.vacant ?? summary.rooms.ended;
  const occupancy = summary.rooms.occupancyPercent ?? 0;
  const hkPending = summary.rooms.dirty + summary.rooms.cleaning;
  const analytics = summary.analytics;
  const chart =
    range === "today" ? analytics?.salesTodayHours || [] : range === "month" ? analytics?.salesMonth || [] : analytics?.salesWeek || [];
  const statusTotal = analytics?.statuses.reduce((sum, slice) => sum + slice.count, 0) || 0;
  const statusSlices = analytics?.statuses || [];
  const recent = analytics?.recentOrders.slice(0, 5) || [];
  const top = analytics?.topWeek.length ? analytics.topWeek : summary.orders.topItems.map((item) => ({ ...item, sales: 0 }));

  return (
    <div className="min-w-0 space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <HoKpi title="Room service orders" value={String(summary.orders.todayCount)} detail={analytics ? changeText(analytics.ordersToday, analytics.ordersYesterday) : `${summary.orders.open} open`} spark={analytics?.sparkOrders || [0]} icon="orders" />
        <HoKpi title="Room service sales" value={summary.orders.todaySalesLabel} detail={analytics ? changeText(analytics.salesToday, analytics.salesYesterday) : "Today"} spark={analytics?.sparkSales || [0]} icon="sales" />
        <HoKpi title="Occupied rooms" value={`${summary.rooms.active} / ${summary.rooms.total}`} detail={`${occupancy}% occupied · ${vacant} vacant`} icon="rooms" />
        <HoKpi title="Open folio" value={summary.folio?.openRemainingLabel || "₹0"} detail={`Settled today ${summary.folio?.settledTodayLabel || "₹0"}`} icon="folio" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Mini title="Today stays" value={String(summary.rooms.checkInsToday ?? 0)} detail={`${summary.rooms.checkInsToday ?? 0} check-in · ${summary.rooms.checkOutsToday ?? 0} check-out`} />
        <Mini title="Housekeeping" value={String(hkPending)} detail={`${summary.rooms.dirty} dirty · ${summary.rooms.cleaning} cleaning · ${summary.rooms.ready} ready`} />
        <Mini title="Open kitchen" value={String(summary.orders.open)} detail={`${summary.orders.received} new · ${summary.orders.ready} ready`} />
      </div>

      <section className="ho-card px-5 py-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Needs attention</h2>
            <p className="mt-1 text-sm text-[#8b93a7]">Desk actions that keep the property moving.</p>
          </div>
        </div>
        <ul className="mt-2">
          <Attention ready={hkPending === 0} text={hkPending > 0 ? `${hkPending} room(s) need housekeeping before check-in` : "All rooms Ready for housekeeping"} action="Open Stays" onClick={onGoStays} />
          <Attention ready={vacant === 0} text={vacant > 0 ? `${vacant} room(s) vacant — check in guest (save OTP email)` : "All rooms have active stays"} action="Open Stays" onClick={onGoStays} />
          {onGoReports ? (
            <Attention ready text={`Occupancy ${occupancy}% · today ${summary.rooms.checkInsToday ?? 0} in / ${summary.rooms.checkOutsToday ?? 0} out`} action="Open Reports" onClick={onGoReports} />
          ) : null}
          <Attention ready text={`${summary.rooms.total} room(s) on property — add type, edit, or delete vacant`} action="Open Rooms" onClick={onGoRooms} />
          <Attention ready={summary.orders.open === 0} text={summary.orders.open > 0 ? `${summary.orders.open} room-service order(s) in kitchen` : "No open room-service orders"} action="Open Orders" onClick={onGoOrders} />
        </ul>
      </section>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.7fr_1fr]">
        <section className="min-w-0 ho-card p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Sales overview</h2>
              <p className="text-sm text-[#8b93a7]">
                {range === "today" ? "Today’s room-service value by hour" : range === "month" ? "Daily room-service sales this month" : "Daily room-service sales for the last 7 days"}
              </p>
            </div>
            <div className="flex rounded-full bg-[#f4f6fb] p-1">
              {(
                [
                  ["today", "Today"],
                  ["week", "This Week"],
                  ["month", "This Month"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRange(id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${range === id ? "bg-[#7c5cfc] text-white" : "text-[#6b7280]"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="ho-chart">
            <SalesLineChart points={chart} />
          </div>
        </section>
        <section className="ho-card p-5">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Order status</h2>
          <StatusDonut slices={statusSlices} total={statusTotal} />
        </section>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.7fr_1fr]">
        <section className="min-w-0 ho-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Recent orders</h2>
            <button type="button" onClick={onGoOrders} className="text-sm font-semibold text-[#7c5cfc]">
              View all →
            </button>
          </div>
          <ul className="space-y-3 lg:hidden">
            {recent.length === 0 ? (
              <li className="py-4 text-sm text-[#8b93a7]">No room-service orders yet.</li>
            ) : (
              recent.map((order) => (
                <li key={order.id} className="rounded-xl border border-[#eceef5] px-3 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">#{order.id}</p>
                    <HoPill tone={orderTone(order.status)}>{statusLabel(order.status)}</HoPill>
                  </div>
                  <p className="mt-1 text-sm text-[#5d6578]">
                    {order.roomLabel} · {order.itemsLabel}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="font-semibold">{formatRupee(order.amount)}</span>
                    <span className="text-[#8b93a7]">
                      {new Date(order.placedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                </li>
              ))
            )}
          </ul>
          <div className="hidden overflow-x-auto lg:block">
            <table className="ho-table min-w-[640px]">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Room</th>
                  <th>Items</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-[#8b93a7]">
                      No room-service orders yet.
                    </td>
                  </tr>
                ) : (
                  recent.map((order) => (
                    <tr key={order.id}>
                      <td className="font-semibold">#{order.id}</td>
                      <td>{order.roomLabel}</td>
                      <td className="max-w-[220px] truncate text-[#5d6578]">{order.itemsLabel}</td>
                      <td className="font-semibold">{formatRupee(order.amount)}</td>
                      <td>
                        <HoPill tone={orderTone(order.status)}>{statusLabel(order.status)}</HoPill>
                      </td>
                      <td className="text-[#8b93a7]">
                        {new Date(order.placedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
        <section className="ho-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Top selling items</h2>
            <span className="text-xs font-semibold text-[#8b93a7]">{analytics?.topWeek.length ? "This Week" : "Today"}</span>
          </div>
          <div className="space-y-3">
            {top.length === 0 ? (
              <p className="text-sm text-[#8b93a7]">No room-service tickets yet.</p>
            ) : (
              top.map((item, index) => (
                <div key={item.name} className="flex items-center gap-3 rounded-xl bg-[#f7f8fc] px-3 py-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-bold text-[#7c5cfc]">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{item.name}</p>
                    <p className="text-xs text-[#8b93a7]">{item.qty} orders</p>
                  </div>
                  {"sales" in item && item.sales > 0 ? <p className="text-sm font-semibold">{formatRupee(item.sales)}</p> : null}
                </div>
              ))
            )}
          </div>
          <p className="mt-4 text-xs text-[#8b93a7]">Reception: {summary.hotel.reception}</p>
        </section>
      </div>
    </div>
  );
}

function Mini({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <article className="ho-card p-4">
      <p className="text-sm text-[#8b93a7]">{title}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-[#8b93a7]">{detail}</p>
    </article>
  );
}

function Attention({
  text,
  action,
  onClick,
  ready,
}: {
  text: string;
  action: string;
  onClick: () => void;
  ready: boolean;
}) {
  return (
    <li className="ho-attention">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <HoPill tone={ready ? "ok" : "warn"}>{ready ? "Clear" : "Action"}</HoPill>
        <span className="min-w-0 flex-1 leading-5">{text}</span>
      </div>
      <button type="button" onClick={onClick} className="text-sm font-semibold text-[#7c5cfc]">
        {action}
      </button>
    </li>
  );
}
