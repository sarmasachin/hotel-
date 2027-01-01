"use client";

import { formatSheetInr, type SheetKpis } from "@/components/hotel/hotel-sheet-utils";
import { IconDownload, IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";

export function HotelOwnerSheetHero({
  hotelName,
  kpis,
  loading,
  canExport,
  exportCount,
  lastSyncedLabel,
  onBookNew,
  onExport,
  onJumpToday,
  onRefresh,
  onOpenPending,
  onFilterFree,
}: {
  hotelName?: string;
  kpis: SheetKpis;
  loading: boolean;
  canExport: boolean;
  exportCount: number;
  lastSyncedLabel: string;
  onBookNew: () => void;
  onExport: () => void;
  onJumpToday: () => void;
  onRefresh: () => void;
  onOpenPending: () => void;
  onFilterFree: () => void;
}) {
  return (
    <section className="ho-hero ho-book-hero">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0 max-w-xl">
          <span className="ho-hero-eyebrow">
            <span className="ho-hero-dot" />
            Reservations Desk · {hotelName || "Hotel OS"}
          </span>
          <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Room booking &amp; calendar
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            Visual availability matrix, instant bookings, PDF vouchers, confirmation emails, and 1-tap check-in across every room.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={onBookNew} className="ho-hero-btn gap-1.5">
              <span>+</span>
              Book room
            </button>
            <button
              type="button"
              onClick={onExport}
              disabled={!canExport}
              className="ho-hero-btn-ghost gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconDownload className="h-4 w-4" />
              Export CSV{exportCount > 0 ? ` (${exportCount})` : ""}
            </button>
            <button type="button" onClick={onJumpToday} className="ho-hero-btn-ghost">
              Today
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="ho-hero-btn-ghost gap-2 disabled:opacity-60"
            >
              <IconRefresh className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Syncing…" : "Refresh"}
            </button>
            {lastSyncedLabel ? (
              <span className="ml-1 text-xs font-medium text-slate-300/80">
                Updated {lastSyncedLabel}
              </span>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:min-w-[660px]">
          <button type="button" onClick={onFilterFree} className="ho-book-tile is-free">
            <p className="ho-hero-tile-label">Free today</p>
            <p className="ho-hero-tile-val flex items-center gap-2">
              {kpis.freeToday}
              {kpis.freeToday > 0 ? (
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.2)]" />
              ) : null}
            </p>
            <p className="ho-hero-tile-sub">of {kpis.totalRooms} rooms</p>
          </button>

          <div className="ho-book-tile">
            <p className="ho-hero-tile-label">Occupied</p>
            <p className="ho-hero-tile-val">{kpis.occupiedToday + kpis.bookedToday}</p>
            <p className="ho-hero-tile-sub">{kpis.occupancyPercent}% occ tonight</p>
          </div>

          <div className="ho-book-tile">
            <p className="ho-hero-tile-label">In / Out</p>
            <p className="ho-hero-tile-val">
              {kpis.arrivalsToday}
              <span className="mx-1 text-base font-normal text-slate-400">/</span>
              {kpis.checkoutsToday}
            </p>
            <p className="ho-hero-tile-sub">Arrivals &amp; exits</p>
          </div>

          <button type="button" onClick={onOpenPending} className="ho-book-tile is-warn">
            <p className="ho-hero-tile-label">Pending mail</p>
            <p className="ho-hero-tile-val flex items-center gap-2">
              {kpis.unconfirmedCount}
              {kpis.unconfirmedCount > 0 ? (
                <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.22)]" />
              ) : null}
            </p>
            <p className="ho-hero-tile-sub">Need confirm</p>
          </button>

          <div className="ho-book-tile is-rev col-span-2 sm:col-span-1">
            <p className="ho-hero-tile-label">Pipeline</p>
            <p className="ho-hero-tile-val">{formatSheetInr(kpis.pipelineRevenue)}</p>
            <p className="ho-hero-tile-sub">Adv {formatSheetInr(kpis.totalAdvance)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
