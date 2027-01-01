"use client";

import { formatHotelRupee } from "@/lib/demo-hotel";
import { IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";

export type RoomsKpis = {
  total: number;
  totalCapacity: number;
  availableReady: number;
  occupied: number;
  needsCleaning: number;
  ooo: number;
  avgRate: number;
};

export function HotelOwnerRoomsHero({
  kpis,
  loading,
  showAdd,
  showBulk,
  onToggleAdd,
  onToggleBulk,
  onRefresh,
  onFilterReady,
  onFilterCleaning,
}: {
  kpis: RoomsKpis;
  loading: boolean;
  showAdd: boolean;
  showBulk: boolean;
  onToggleAdd: () => void;
  onToggleBulk: () => void;
  onRefresh: () => void;
  onFilterReady: () => void;
  onFilterCleaning: () => void;
}) {
  return (
    <section className="ho-hero ho-rooms-hero">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0 max-w-xl">
          <span className="ho-hero-eyebrow">
            <span className="ho-hero-dot" />
            Room Inventory · Hotel OS
          </span>
          <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Rooms &amp; housekeeping
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            Manage room types, nightly rates, photos, Wi-Fi, live housekeeping status, maintenance blocks, and door QR links.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={onToggleAdd} className="ho-hero-btn gap-1.5">
              <span>{showAdd ? "×" : "+"}</span>
              {showAdd ? "Close form" : "Add room"}
            </button>
            <button type="button" onClick={onToggleBulk} className="ho-hero-btn-ghost">
              {showBulk ? "Close bulk" : "Bulk add"}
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
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:min-w-[640px]">
          <div className="ho-rooms-tile">
            <p className="ho-hero-tile-label">Total rooms</p>
            <p className="ho-hero-tile-val">{kpis.total}</p>
            <p className="ho-hero-tile-sub">{kpis.totalCapacity} guest cap.</p>
          </div>

          <button type="button" onClick={onFilterReady} className="ho-rooms-tile is-ready">
            <p className="ho-hero-tile-label">Ready now</p>
            <p className="ho-hero-tile-val flex items-center gap-2">
              {kpis.availableReady}
              {kpis.availableReady > 0 ? (
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.22)]" />
              ) : null}
            </p>
            <p className="ho-hero-tile-sub">Vacant &amp; clean</p>
          </button>

          <div className="ho-rooms-tile">
            <p className="ho-hero-tile-label">Occupied</p>
            <p className="ho-hero-tile-val">{kpis.occupied}</p>
            <p className="ho-hero-tile-sub">{kpis.ooo > 0 ? `${kpis.ooo} out of order` : "Active stays"}</p>
          </div>

          <button type="button" onClick={onFilterCleaning} className="ho-rooms-tile is-warn">
            <p className="ho-hero-tile-label">Cleaning</p>
            <p className="ho-hero-tile-val flex items-center gap-2">
              {kpis.needsCleaning}
              {kpis.needsCleaning > 0 ? (
                <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.22)]" />
              ) : null}
            </p>
            <p className="ho-hero-tile-sub">Dirty / in progress</p>
          </button>

          <div className="ho-rooms-tile is-rate col-span-2 sm:col-span-1">
            <p className="ho-hero-tile-label">Avg rate</p>
            <p className="ho-hero-tile-val">{formatHotelRupee(kpis.avgRate)}</p>
            <p className="ho-hero-tile-sub">Per night</p>
          </div>
        </div>
      </div>
    </section>
  );
}
