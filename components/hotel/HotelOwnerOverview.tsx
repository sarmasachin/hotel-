"use client";

import { useEffect, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { HotelExecutiveData } from "@/lib/hotel-executive-types";
import type { HotelOwnerAnalytics } from "@/lib/hotel-owner-analytics";
import { safeReadJson } from "@/lib/hotel-owner-error";
import { HotelOwnerDashboardHero } from "@/components/hotel/HotelOwnerDashboardHero";
import { HotelOwnerActionFlow } from "@/components/hotel/HotelOwnerActionFlow";
import { PaymentSplitDonut } from "@/components/hotel/HotelOwnerCharts";
import { HotelOwnerTodayDesk, type HotelTodayDesk } from "@/components/hotel/HotelOwnerTodayDesk";
import { HoPill, orderTone } from "@/components/hotel/HotelOwnerUi";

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
  desk?: HotelTodayDesk & { openRequestsCount?: number };
};

function statusLabel(status: string) {
  if (status === "received") return "Pending";
  if (status === "preparing") return "Preparing";
  if (status === "ready") return "Ready";
  if (status === "served") return "Served";
  return status;
}

export function HotelOwnerOverview({
  slug,
  summary,
  onGoSheet,
  onGoStays,
  onGoBills,
  onGoOrders,
  onGoRequests,
  onGoAnalytics,
}: {
  slug: string;
  summary: Summary;
  onGoSheet: () => void;
  onGoStays: () => void;
  onGoBills: () => void;
  onGoOrders: () => void;
  onGoRequests: () => void;
  onGoAnalytics: () => void;
}) {
  const [exec, setExec] = useState<HotelExecutiveData | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/hotel-owner/executive?slug=${encodeURIComponent(slug)}&range=7d`, {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = await safeReadJson<{ executive?: HotelExecutiveData }>(res);
        if (res.ok && data?.ok && data.executive) setExec(data.executive);
      } catch {
        // fallback cleanly to summary props
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug, summary.orders.open, summary.rooms.active]);

  const today = exec?.today;
  const recent = summary.analytics?.recentOrders.slice(0, 5) || [];
  const top = (summary.analytics?.topWeek.length ? summary.analytics.topWeek : summary.orders.topItems.map((i) => ({ ...i, sales: 0 }))).slice(0, 3);

  const openFolioFallback = Number((summary.folio?.openRemainingLabel || "0").replace(/[^\d]/g, "")) || 0;
  const rsTodayFallback = Number((summary.orders.todaySalesLabel || "0").replace(/[^\d]/g, "")) || 0;
  const roomTodayFallback = Number((summary.folio?.settledTodayLabel || "0").replace(/[^\d]/g, "")) || 0;

  return (
    <div className="min-w-0 space-y-5">
      <HotelOwnerDashboardHero
        hotelName={summary.hotel.name}
        totalRevenueToday={today ? today.totalRevenue : roomTodayFallback + rsTodayFallback}
        roomSettledToday={today ? today.roomSettled : roomTodayFallback}
        roomServiceToday={today ? today.roomServiceSales : rsTodayFallback}
        activeRooms={today ? today.activeRooms : summary.rooms.active}
        totalRooms={today ? today.totalRooms : summary.rooms.total}
        occupancyPercent={today ? today.occupancyPercent : summary.rooms.occupancyPercent ?? 0}
        openFolio={today ? today.openFolio : openFolioFallback}
        onBookRoom={onGoSheet}
        onOpenStays={onGoStays}
        onOpenBills={onGoBills}
        onOpenAnalytics={onGoAnalytics}
      />

      <HotelOwnerActionFlow
        arrivals={today ? today.arrivals : summary.desk?.arrivals.length || 0}
        staying={today ? today.activeRooms : summary.rooms.active}
        departures={today ? today.departures : summary.desk?.departures.length || 0}
        dirtyRooms={today ? today.dirtyRooms : summary.rooms.dirty + summary.rooms.cleaning}
        openRequests={today ? today.openRequests : summary.desk?.openRequestsCount ?? 0}
        openKitchen={today ? today.openKitchen : summary.orders.open}
        onOpenSheet={onGoSheet}
        onOpenStays={onGoStays}
        onOpenRequests={onGoRequests}
        onOpenOrders={onGoOrders}
      />

      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="min-w-0">
          {summary.desk ? (
            <HotelOwnerTodayDesk desk={summary.desk} onOpenBooking={onGoSheet} onOpenStays={onGoStays} />
          ) : null}
        </div>
        <section className="ho-card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-tight">Today’s collections</h2>
              <button type="button" onClick={onGoBills} className="text-xs font-semibold text-[#7c5cfc]">
                Bill history →
              </button>
            </div>
            <p className="mt-1 text-xs text-[#8b93a7]">Live settled split across UPI, Cash &amp; Card (IST).</p>
            <div className="mt-4">
              <PaymentSplitDonut
                cash={today?.cash || 0}
                upi={today?.upi || 0}
                card={today?.card || 0}
              />
            </div>
          </div>
          <p className="mt-4 border-t border-[#eef1f7] pt-3 text-xs text-[#8b93a7]">
            Reception line: <span className="font-semibold text-[#475569]">{summary.hotel.reception}</span>
          </p>
        </section>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className="ho-card min-w-0 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Recent room-service orders</h2>
            <button type="button" onClick={onGoOrders} className="text-xs font-semibold text-[#7c5cfc]">
              View all →
            </button>
          </div>
          {recent.length === 0 ? (
            <p className="py-4 text-sm text-[#8b93a7]">No room-service orders yet today.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="ho-table min-w-[520px]">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Room</th>
                    <th>Items</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((order) => (
                    <tr key={order.id}>
                      <td className="font-semibold">#{order.id}</td>
                      <td>{order.roomLabel}</td>
                      <td className="max-w-[200px] truncate text-[#5d6578]">{order.itemsLabel}</td>
                      <td className="font-semibold tabular-nums">{formatRupee(order.amount)}</td>
                      <td>
                        <HoPill tone={orderTone(order.status)}>{statusLabel(order.status)}</HoPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="ho-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Top selling</h2>
            <button type="button" onClick={onGoAnalytics} className="text-xs font-semibold text-[#7c5cfc]">
              Analytics →
            </button>
          </div>
          {top.length === 0 ? (
            <p className="py-4 text-sm text-[#8b93a7]">No room-service item sales yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {top.map((item, idx) => (
                <li key={item.name} className="flex items-center gap-3 rounded-xl bg-[#f7f8fc] px-3 py-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-[#7c5cfc]">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{item.name}</p>
                    <p className="text-xs text-[#8b93a7]">{item.qty} sold</p>
                  </div>
                  {"sales" in item && item.sales > 0 ? (
                    <span className="text-sm font-semibold tabular-nums">{formatRupee(item.sales)}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
