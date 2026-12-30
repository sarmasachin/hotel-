"use client";

import { useEffect } from "react";
import { formatRupee } from "@/lib/format-rupee";
import { CountLineChart, PeakBars, SalesLineChart, StatusDonut } from "@/components/owner/OwnerCharts";
import { HoKpi, HoPageHead } from "@/components/hotel/HotelOwnerUi";
import type { HotelOwnerAnalytics } from "@/lib/hotel-owner-analytics";
import { HotelOwnerRevenuePanel, type HotelRoomRevenue } from "@/components/hotel/HotelOwnerRevenuePanel";

export function HotelOwnerAnalyticsPanel({
  analytics,
  occupancy,
  housekeeping,
  openFolio,
  revenue,
}: {
  analytics: HotelOwnerAnalytics;
  occupancy: string;
  housekeeping: string;
  openFolio: string;
  revenue?: HotelRoomRevenue;
}) {
  const statusTotal = analytics.statuses.reduce((sum, slice) => sum + slice.count, 0);
  const statusSlices = analytics.statuses;
  useEffect(() => {
    const chart = document.querySelector<HTMLElement>(".hotel-owner-admin .ho-peak")?.closest<HTMLElement>(".ho-chart");
    if (!chart) return;
    const bars = [...chart.querySelectorAll<HTMLElement>(".ho-peak .flex.h-full")];
    const tallest = bars.reduce<HTMLElement | null>((best, bar) => {
      const height = bar.querySelector("div")?.offsetHeight || 0;
      const bestHeight = best?.querySelector("div")?.offsetHeight || 0;
      return !best || height > bestHeight ? bar : best;
    }, null);
    if (!tallest || (tallest.querySelector("div")?.offsetHeight || 0) === 0) return;
    const left = tallest.getBoundingClientRect().left - chart.getBoundingClientRect().left + chart.scrollLeft;
    chart.scrollLeft = Math.max(0, left - chart.clientWidth / 2 + tallest.offsetWidth / 2);
  }, [analytics.peakHours]);
  return (
    <div className="min-w-0 space-y-4">
      <HoPageHead
        eyebrow="Performance"
        title="Analytics"
        detail="Room-service orders, sales, occupancy, and open folio for this hotel."
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <HoKpi title="Week orders" value={String(analytics.weekOrders)} detail={`${analytics.monthOrders} this month`} icon="orders" />
        <HoKpi title="Week sales" value={formatRupee(analytics.weekSales)} detail={`${formatRupee(analytics.monthSales)} this month`} icon="sales" />
        <HoKpi title="Occupancy" value={occupancy} detail={housekeeping} icon="rooms" />
        <HoKpi title="Open folio" value={openFolio} detail="Active stays not yet settled" icon="folio" />
      </div>

      {revenue ? <HotelOwnerRevenuePanel revenue={revenue} /> : null}

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <section className="ho-card p-5">
          <h2 className="text-lg font-semibold tracking-tight">Sales this week</h2>
          <p className="mb-3 text-sm text-[#8b93a7]">Room-service sales for the last 7 days</p>
          <div className="ho-chart">
            <SalesLineChart points={analytics.salesWeek} />
          </div>
        </section>
        <section className="ho-card p-5">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Today’s order status</h2>
          <StatusDonut slices={statusSlices} total={statusTotal} />
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="ho-card p-5">
          <h2 className="text-lg font-semibold tracking-tight">Orders this week</h2>
          <p className="mb-3 text-sm text-[#8b93a7]">Room-service tickets by day</p>
          <div className="ho-chart">
            <CountLineChart points={analytics.ordersWeek} />
          </div>
        </section>
        <section className="ho-card p-5">
          <h2 className="text-lg font-semibold tracking-tight">Peak hours</h2>
          <p className="mb-3 text-sm text-[#8b93a7]">
            {analytics.peakOrders > 0
              ? `${analytics.peakLabel} · ${analytics.peakOrders} ${analytics.peakOrders === 1 ? "order" : "orders"} this week`
              : "No room-service orders this week"}
          </p>
          <div className="ho-chart">
            <div className="ho-peak">
              <PeakBars points={analytics.peakHours} />
            </div>
          </div>
        </section>
      </div>

      <section className="ho-card p-5">
        <h2 className="text-lg font-semibold tracking-tight">Top items this week</h2>
        {analytics.topWeek.length === 0 ? (
          <p className="mt-3 text-sm text-[#8b93a7]">No room-service item sales this week.</p>
        ) : (
          <>
            <ul className="mt-4 space-y-3 lg:hidden">
              {analytics.topWeek.map((item, index) => (
                <li key={item.name} className="flex items-center gap-3 rounded-xl border border-[#eceef5] px-3 py-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3efff] text-xs font-bold text-[#7c5cfc]">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{item.name}</p>
                    <p className="text-xs text-[#8b93a7]">{item.qty} orders</p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold">{formatRupee(item.sales)}</p>
                </li>
              ))}
            </ul>
            <div className="mt-4 hidden overflow-x-auto lg:block">
              <table className="ho-table min-w-[520px]">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Item</th>
                    <th>Orders</th>
                    <th>Sales</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.topWeek.map((item, index) => (
                    <tr key={item.name}>
                      <td className="font-semibold text-[#7c5cfc]">{index + 1}</td>
                      <td className="font-semibold">{item.name}</td>
                      <td>{item.qty}</td>
                      <td className="font-semibold">{formatRupee(item.sales)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
