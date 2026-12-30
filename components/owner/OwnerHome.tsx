"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { formatRupee } from "@/lib/format-rupee";
import type { MenuItem } from "@/lib/demo-menu";
import type { OwnerReport } from "@/lib/owner-reports";
import { ownerStatusLabel } from "@/lib/owner-status";
import { OwnerHomeAlerts, OwnerRangeBar } from "@/components/owner/OwnerHomeExtras";
import { OwnerHomeOps } from "@/components/owner/OwnerHomeOps";
import { SalesLineChart, Sparkline, StatusDonut } from "@/components/owner/OwnerCharts";
import { OwnerScanCharts, OwnerScanFooter, OwnerScanKpis } from "@/components/owner/OwnerExtraAnalytics";
import type { OwnerTab } from "@/components/owner/OwnerShell";

type SalesRange = "today" | "week" | "month";

function changeText(current: number, previous: number) {
  if (previous === 0 && current === 0) return "0% vs yesterday";
  if (previous === 0) return "New vs yesterday";
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? "↑" : "↓";
  return `${sign} ${Math.abs(pct).toFixed(1)}% vs yesterday`;
}

function statusClass(status: string) {
  if (status === "received") return "bg-[#f3efff] text-[#7c5cfc]";
  if (status === "preparing") return "bg-[#fff6e5] text-[#d09212]";
  if (status === "ready") return "bg-[#e9fbf3] text-[#1f9d63]";
  if (status === "cancelled") return "bg-[#fdecee] text-[#d1434b]";
  return "bg-[#eef5ff] text-[#3b82f6]";
}

export function OwnerHome({
  report,
  soldOut,
  from,
  to,
  onFrom,
  onTo,
  onApplyRange,
  onClearRange,
  onOpen,
}: {
  report: OwnerReport;
  soldOut: MenuItem[];
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  onApplyRange: () => void;
  onClearRange: () => void;
  onOpen: (tab: OwnerTab) => void;
}) {
  const [range, setRange] = useState<SalesRange>("week");
  const today = report.rangePeriod || report.today;
  const occupied = today.tableCount === 0 ? 0 : Math.round((today.activeTables / today.tableCount) * 100);
  const chart = report.range ? report.salesRange : range === "today" ? report.salesToday : range === "month" ? report.salesMonth : report.salesWeek;
  const statusTotal = report.statuses.reduce((sum, slice) => sum + slice.count, 0);
  const recent = useMemo(() => report.recentOrders.slice(0, 5), [report.recentOrders]);

  return (
    <div className="space-y-5">
      <OwnerRangeBar from={from} to={to} onFrom={onFrom} onTo={onTo} onApply={onApplyRange} onClear={onClearRange} />
      <OwnerHomeAlerts report={report} soldOut={soldOut} onOpen={onOpen} />
      <OwnerHomeOps slug={report.slug} onOpen={onOpen} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Kpi title="Total Orders" value={String(today.orders)} change={report.range ? "Selected dates" : changeText(today.orders, today.previousOrders)} spark={today.sparkOrders} color="#7c5cfc" icon="🛒" />
        <Kpi title="Total Sales" value={formatRupee(today.salesTotal)} change={report.range ? `${report.range.from} to ${report.range.to}` : changeText(today.salesTotal, today.previousSales)} spark={today.sparkSales} color="#22c55e" icon="₹" />
        <Kpi
          title="Active Tables"
          value={`${today.activeTables} / ${today.tableCount}`}
          change={`${occupied}% occupied`}
          spark={today.sparkOrders}
          color="#f5b942"
          icon="🍽"
        />
        <Kpi
          title="New Customers"
          value={String(today.newCustomers)}
          change={report.range ? "Selected dates" : changeText(today.newCustomers, today.previousCustomers)}
          spark={today.sparkCustomers}
          color="#60a5fa"
          icon="👤"
        />
      </div>

      {report.analytics ? <OwnerScanKpis report={report} /> : null}

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Sales Overview</h2>
              <p className="text-sm text-[#8b93a7]">
                {report.range
                  ? `Paid sales from ${report.range.from} to ${report.range.to}`
                  : range === "today"
                    ? "Today’s order value by hour"
                    : range === "month"
                      ? "Daily sales this month"
                      : "Daily sales for the last 7 days"}
              </p>
            </div>
            {report.range ? null : (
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
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      range === id ? "bg-[#7c5cfc] text-white" : "text-[#6b7280]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <SalesLineChart points={chart} />
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <h2 className="mb-4 text-lg font-semibold">Order Status</h2>
          <StatusDonut slices={report.statuses} total={statusTotal} />
        </section>
      </div>

      {report.analytics ? <OwnerScanCharts report={report} /> : null}

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recent Orders</h2>
            <button type="button" onClick={() => onOpen("orders")} className="text-sm font-semibold text-[#7c5cfc]">
              View All →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-[#8b93a7]">
                <tr>
                  <th className="pb-3 font-medium">Order ID</th>
                  <th className="pb-3 font-medium">Table</th>
                  <th className="pb-3 font-medium">Items</th>
                  <th className="pb-3 font-medium">Amount</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Time</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-[#8b93a7]">
                      No orders yet.
                    </td>
                  </tr>
                ) : (
                  recent.map((order) => (
                    <tr key={order.id} className="border-t border-[#f0f2f7]">
                      <td className="py-3 font-semibold">#{order.id}</td>
                      <td className="py-3">{order.tableLabel}</td>
                      <td className="max-w-[220px] truncate py-3 text-[#5d6578]">{order.itemsLabel}</td>
                      <td className="py-3 font-semibold">{formatRupee(order.amount)}</td>
                      <td className="py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(order.status)}`}>
                          {ownerStatusLabel(order.status)}
                        </span>
                      </td>
                      <td className="py-3 text-[#8b93a7]">
                        {new Date(order.placedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Top Selling Items</h2>
            <span className="text-xs font-semibold text-[#8b93a7]">{report.range ? "Selected dates" : "This Week"}</span>
          </div>
          <div className="space-y-3">
            {report.topWeek.length === 0 ? (
              <p className="text-sm text-[#8b93a7]">{report.range ? "No item sales in these dates." : "No item sales this week."}</p>
            ) : (
              report.topWeek.map((item, index) => (
                <div key={item.id} className="flex items-center gap-3">
                  <span className="w-4 text-sm font-semibold text-[#8b93a7]">{index + 1}</span>
                  <Image src={item.image} alt="" width={44} height={44} unoptimized={item.image.startsWith("/api/")} className="h-11 w-11 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{item.name}</p>
                    <p className="text-xs text-[#8b93a7]">{item.qty} orders</p>
                  </div>
                  <p className="text-sm font-semibold">{formatRupee(item.sales)}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {report.analytics ? <OwnerScanFooter report={report} /> : null}
    </div>
  );
}

function Kpi({
  title,
  value,
  change,
  spark,
  color,
  icon,
}: {
  title: string;
  value: string;
  change: string;
  spark: number[];
  color: string;
  icon: string;
}) {
  return (
    <article className="rounded-2xl bg-white p-4 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold"
            style={{ background: `${color}22`, color }}
          >
            {icon}
          </span>
          <div>
            <p className="text-sm text-[#8b93a7]">{title}</p>
            <p className="mt-1 text-[28px] font-bold leading-none">{value}</p>
            <p className="mt-2 text-xs font-semibold text-[#22c55e]">{change}</p>
          </div>
        </div>
        <Sparkline values={spark} color={color} />
      </div>
    </article>
  );
}