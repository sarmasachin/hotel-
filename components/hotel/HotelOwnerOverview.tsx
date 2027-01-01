"use client";

import { useEffect, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { ExecutiveRange, HotelExecutiveData } from "@/lib/hotel-executive-types";
import type { HotelOwnerAnalytics } from "@/lib/hotel-owner-analytics";
import { safeReadJson } from "@/lib/hotel-owner-error";
import { HotelOwnerDashboardHero } from "@/components/hotel/HotelOwnerDashboardHero";
import { HotelOwnerActionFlow } from "@/components/hotel/HotelOwnerActionFlow";
import { PaymentSplitDonut, SmoothRevenueChart } from "@/components/hotel/HotelOwnerCharts";
import { HotelOwnerTodayDesk, type HotelTodayDesk } from "@/components/hotel/HotelOwnerTodayDesk";
import { HotelOwnerRoomPulse, type PulseRoom } from "@/components/hotel/HotelOwnerRoomPulse";
import { HotelOwnerVipGuestsCard } from "@/components/hotel/HotelOwnerVipGuestsCard";
import { HotelOwnerKitchenPulse } from "@/components/hotel/HotelOwnerKitchenPulse";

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

export function HotelOwnerOverview({
  slug,
  summary,
  rooms = [],
  onGoSheet,
  onGoStays,
  onGoBills,
  onGoRooms,
  onGoGuests,
  onGoOrders,
  onGoRequests,
  onGoAnalytics,
}: {
  slug: string;
  summary: Summary;
  rooms?: PulseRoom[];
  onGoSheet: () => void;
  onGoStays: () => void;
  onGoBills: () => void;
  onGoRooms?: () => void;
  onGoGuests?: () => void;
  onGoOrders: () => void;
  onGoRequests: () => void;
  onGoAnalytics: () => void;
}) {
  const [range, setRange] = useState<ExecutiveRange>("7d");
  const [exec, setExec] = useState<HotelExecutiveData | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/hotel-owner/executive?slug=${encodeURIComponent(slug)}&range=${range}`, {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then(async (res) => {
        const data = await safeReadJson<{ executive?: HotelExecutiveData }>(res);
        if (!cancelled && res.ok && data?.ok && data.executive) {
          setExec(data.executive);
        }
      })
      .catch(() => {
        // gracefully fall back to live summary props
      });
    return () => {
      cancelled = true;
    };
  }, [slug, range, summary.orders.open, summary.rooms.active]);

  const today = exec?.today;
  const recent = summary.analytics?.recentOrders.slice(0, 5) || [];
  const topItems = exec?.topItems?.length
    ? exec.topItems
    : (summary.analytics?.topWeek.length
        ? summary.analytics.topWeek
        : summary.orders.topItems.map((i) => ({ ...i, sales: 0 }))
      ).map((i) => ({ name: i.name, qty: i.qty, sales: "sales" in i ? i.sales : 0, sharePercent: 50 }));

  const openFolioFallback = Number((summary.folio?.openRemainingLabel || "0").replace(/[^\d]/g, "")) || 0;
  const rsTodayFallback = Number((summary.orders.todaySalesLabel || "0").replace(/[^\d]/g, "")) || 0;
  const roomTodayFallback = Number((summary.folio?.settledTodayLabel || "0").replace(/[^\d]/g, "")) || 0;
  const rangeLabel = range === "7d" ? "Last 7 days" : range === "30d" ? "Last 30 days" : "This month";

  return (
    <div className="min-w-0 space-y-5">
      <HotelOwnerDashboardHero
        hotelName={summary.hotel.name}
        range={range}
        totalRevenueToday={today ? today.totalRevenue : roomTodayFallback + rsTodayFallback}
        roomSettledToday={today ? today.roomSettled : roomTodayFallback}
        roomServiceToday={today ? today.roomServiceSales : rsTodayFallback}
        activeRooms={today ? today.activeRooms : summary.rooms.active}
        totalRooms={today ? today.totalRooms : summary.rooms.total}
        occupancyPercent={today ? today.occupancyPercent : summary.rooms.occupancyPercent ?? 0}
        openFolio={today ? today.openFolio : openFolioFallback}
        adr={exec?.adr || 0}
        revpar={exec?.revpar || 0}
        repeatGuestPercent={exec?.repeatGuestPercent || 0}
        repeatGuestsCount={exec?.repeatGuestsCount || 0}
        onRange={setRange}
        onBookRoom={onGoSheet}
        onOpenStays={onGoStays}
        onOpenBills={onGoBills}
        onOpenRooms={onGoRooms}
        onOpenGuests={onGoGuests}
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

      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.65fr_1fr]">
        <section className="ho-dash-card min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-tight text-[#13162b]">
                Revenue trend · {rangeLabel}
              </h2>
              <p className="mt-0.5 text-xs text-[#8b93a7]">
                Total revenue (indigo) vs room service (emerald dashed).
              </p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold tracking-tight tabular-nums text-[#13162b]">
                {formatRupee(exec?.totalRevenue || 0)}
              </p>
              <p className="text-[11px] font-medium text-[#8b93a7]">
                {exec?.billsCount || 0} settled bill{(exec?.billsCount || 0) === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className="mt-3">
            <SmoothRevenueChart points={exec?.dailyTrend || []} />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#eef1f8] pt-3 text-xs sm:grid-cols-4">
            <MiniStat label="Room revenue" value={formatRupee(exec?.roomRevenue || 0)} />
            <MiniStat label="Room service" value={formatRupee(exec?.roomServiceRevenue || 0)} />
            <MiniStat label="GST collected" value={formatRupee(exec?.gstCollected || 0)} />
            <MiniStat label="Nights sold" value={String(exec?.nightsSold || 0)} />
          </div>
        </section>

        <section className="ho-dash-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold tracking-tight text-[#13162b]">Today’s collections</h2>
              <button type="button" onClick={onGoBills} className="text-xs font-bold text-[#6d5efc] hover:text-[#4f46e5]">
                Bills →
              </button>
            </div>
            <p className="mt-0.5 text-xs text-[#8b93a7]">Live settled split across UPI, Cash &amp; Card (IST).</p>
            <div className="mt-4">
              <PaymentSplitDonut
                cash={today?.cash || 0}
                upi={today?.upi || 0}
                card={today?.card || 0}
              />
            </div>
          </div>
          <p className="mt-4 border-t border-[#eef1f8] pt-3 text-xs text-[#8b93a7]">
            Reception line: <span className="font-semibold text-[#334155]">{summary.hotel.reception}</span>
          </p>
        </section>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="min-w-0">
          {summary.desk ? (
            <HotelOwnerTodayDesk desk={summary.desk} onOpenBooking={onGoSheet} onOpenStays={onGoStays} />
          ) : null}
        </div>
        <HotelOwnerRoomPulse rooms={rooms} onOpenRooms={onGoRooms} onOpenStays={onGoStays} />
      </div>

      <HotelOwnerVipGuestsCard
        hotelName={summary.hotel.name}
        guests={exec?.topGuests || []}
        repeatPercent={exec?.repeatGuestPercent || 0}
        onOpenGuests={onGoGuests}
      />

      <HotelOwnerKitchenPulse
        recentOrders={recent}
        topItems={topItems}
        statusSlices={exec?.statusSlices || []}
        peakLabel={exec?.peakLabel || ""}
        peakOrders={exec?.peakOrders || 0}
        onGoOrders={onGoOrders}
        onGoAnalytics={onGoAnalytics}
      />
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#f8fafc] px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">{label}</p>
      <p className="mt-0.5 text-sm font-bold tabular-nums text-[#13162b]">{value}</p>
    </div>
  );
}
