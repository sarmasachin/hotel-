"use client";

import { formatRupee } from "@/lib/format-rupee";
import type { AnalyticsInsights } from "@/components/hotel/hotel-analytics-utils";

export function HotelOwnerAnalyticsInsights({
  insights,
  roomRevenue,
  roomServiceRevenue,
  peakLabel,
  peakOrders,
}: {
  insights: AnalyticsInsights;
  roomRevenue: number;
  roomServiceRevenue: number;
  peakLabel: string;
  peakOrders: number;
}) {
  return (
    <section className="ho-ana-card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#6d5efc]">
            Smart executive insights
          </p>
          <p className="mt-1 text-sm font-semibold text-[#13162b]">{insights.headlineTip}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700">
            <span className="h-2 w-2 rounded-full bg-indigo-600" aria-hidden />
            Rooms {insights.roomSharePct}%
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
            Room service {insights.rsSharePct}%
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <progress className="ho-ana-mix-bar" max={100} value={insights.roomSharePct} aria-label="Room vs room service revenue mix" />
        <div className="flex justify-between text-[11px] font-semibold text-[#64748b] tabular-nums">
          <span>Rooms: {formatRupee(roomRevenue)}</span>
          <span>Room service: {formatRupee(roomServiceRevenue)}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5">
        <div className="ho-ana-chip">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b93a7]">Avg / day</p>
          <p className="mt-1 text-base font-bold tabular-nums text-[#13162b]">{formatRupee(insights.avgDailyRev)}</p>
        </div>
        <div className="ho-ana-chip">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b93a7]">Avg bill value</p>
          <p className="mt-1 text-base font-bold tabular-nums text-[#13162b]">{formatRupee(insights.avgBillValue)}</p>
        </div>
        <div className="ho-ana-chip">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b93a7]">Discount rate</p>
          <p className="mt-1 text-base font-bold tabular-nums text-emerald-700">{insights.discountRatePct}%</p>
        </div>
        <div className="ho-ana-chip">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b93a7]">Best revenue day</p>
          <p className="mt-1 truncate text-base font-bold tabular-nums text-[#13162b]">
            {insights.bestDay ? insights.bestDay.label : "—"}
          </p>
          {insights.bestDay ? (
            <p className="text-[10.5px] font-semibold text-[#64748b]">{formatRupee(insights.bestDay.totalRevenue)}</p>
          ) : null}
        </div>
        <div className="ho-ana-chip col-span-2 md:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8b93a7]">Peak kitchen hour</p>
          <p className="mt-1 truncate text-base font-bold text-[#13162b]">
            {peakLabel && peakOrders > 0 ? peakLabel : "—"}
          </p>
          {peakOrders > 0 ? (
            <p className="text-[10.5px] font-semibold text-[#64748b]">{peakOrders} order{peakOrders === 1 ? "" : "s"}</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
