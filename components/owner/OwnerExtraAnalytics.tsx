"use client";

import { formatRupee } from "@/lib/format-rupee";
import type { OwnerReport } from "@/lib/owner-reports";
import { CountLineChart, PeakBars, ShareDonut, Sparkline } from "@/components/owner/OwnerCharts";

function weekChange(current: number, previous: number, previousLabel: string) {
  if (previous === 0 && current === 0) return `0% vs ${previousLabel}`;
  if (previous === 0) return `New vs ${previousLabel}`;
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? "↑" : "↓";
  return `${sign} ${Math.abs(pct).toFixed(1)}% vs ${previousLabel}`;
}

function scanChange(current: number | null, previous: number | null, previousLabel: string) {
  if (current == null) return "No QR scans yet";
  if (previous == null) return `New vs ${previousLabel}`;
  return weekChange(current, previous, previousLabel);
}

export function OwnerScanKpis({ report }: { report: OwnerReport }) {
  const analytics = report.analytics;
  const previousLabel = report.range ? "previous dates" : "last week";
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <article className="rounded-2xl bg-white p-4 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3efff] text-sm font-bold text-[#7c5cfc]">
              ▣
            </span>
            <div>
              <p className="text-sm text-[#8b93a7]">Scan Rate</p>
              <p className="mt-1 text-[28px] font-bold leading-none">
                {analytics.scanRate == null ? "—" : `${analytics.scanRate}%`}
              </p>
              <p className="mt-2 text-xs font-semibold text-[#22c55e]">
                {scanChange(analytics.scanRate, analytics.previousScanRate, previousLabel)}
              </p>
            </div>
          </div>
          <Sparkline values={analytics.sparkScans} color="#7c5cfc" />
        </div>
      </article>
      <article className="rounded-2xl bg-white p-4 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef5ff] text-sm font-bold text-[#3b82f6]">
              ₹
            </span>
            <div>
              <p className="text-sm text-[#8b93a7]">Average Order Value</p>
              <p className="mt-1 text-[28px] font-bold leading-none">{formatRupee(analytics.averageOrderValue)}</p>
              <p className="mt-2 text-xs font-semibold text-[#22c55e]">
                {weekChange(analytics.averageOrderValue, analytics.previousAverageOrderValue, previousLabel)}
              </p>
            </div>
          </div>
          <Sparkline values={analytics.sparkAov} color="#3b82f6" />
        </div>
      </article>
    </div>
  );
}

export function OwnerScanCharts({ report }: { report: OwnerReport }) {
  const analytics = report.analytics;
  const sourceTotal = analytics.sources.reduce((sum, slice) => sum + slice.count, 0);
  const valueTotal = analytics.valueBuckets.reduce((sum, slice) => sum + slice.count, 0);
  const windowLabel = report.range ? "Selected dates" : "This Week";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Orders Over Time</h2>
              <p className="text-sm text-[#8b93a7]">
                {report.range ? `Orders from ${report.range.from} to ${report.range.to}` : "Orders for the last 7 days"}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#8b93a7]">{windowLabel}</span>
          </div>
          <CountLineChart points={analytics.ordersWeek} />
        </section>
        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Orders by Source</h2>
            <span className="text-xs font-semibold text-[#8b93a7]">{windowLabel}</span>
          </div>
          <ShareDonut slices={analytics.sources} total={sourceTotal} caption="Orders" />
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr_0.9fr]">
        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Peak Hours (By Orders)</h2>
            {analytics.peakOrders > 0 ? (
              <span className="rounded-full bg-[#f3efff] px-2.5 py-1 text-xs font-semibold text-[#7c5cfc]">
                {analytics.peakLabel} · {analytics.peakOrders} {analytics.peakOrders === 1 ? "order" : "orders"}
              </span>
            ) : null}
          </div>
          <PeakBars points={analytics.peakHours} />
        </section>
        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <h2 className="mb-4 text-lg font-semibold">Order Value Distribution</h2>
          <ShareDonut slices={analytics.valueBuckets} total={valueTotal} caption="Orders" />
        </section>
        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <h2 className="text-lg font-semibold">Insights</h2>
          <ul className="mt-3 space-y-3 text-sm text-[#5d6578]">
            {analytics.insights.map((line) => (
              <li key={line} className="rounded-xl bg-[#f7f5ff] px-3 py-2">
                {line}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export function OwnerScanFooter({ report }: { report: OwnerReport }) {
  const analytics = report.analytics;
  const previousLabel = report.range ? "previous dates" : "last week";
  const cards = [
    ["Total QR Scans", String(analytics.scans), weekChange(analytics.scans, analytics.previousScans, previousLabel), analytics.sparkScans, "#7c5cfc"],
    ["Returning Customers", String(analytics.returningCustomers), weekChange(analytics.returningCustomers, analytics.previousReturningCustomers, previousLabel), analytics.sparkReturning, "#60a5fa"],
    ["Repeat Order Rate", `${analytics.repeatOrderRate}%`, weekChange(analytics.repeatOrderRate, analytics.previousRepeatOrderRate, previousLabel), analytics.sparkRepeat, "#3ecf8e"],
  ] as const;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {cards.map(([title, value, change, spark, color]) => (
        <article key={title} className="rounded-2xl bg-white p-4 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-[#8b93a7]">{title}</p>
              <p className="mt-1 text-[28px] font-bold leading-none">{value}</p>
              <p className="mt-2 text-xs font-semibold text-[#22c55e]">{change}</p>
            </div>
            <Sparkline values={[...spark]} color={color} />
          </div>
        </article>
      ))}
    </div>
  );
}
