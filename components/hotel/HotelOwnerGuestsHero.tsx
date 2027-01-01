"use client";

import { formatInr } from "@/components/hotel/hotel-guests-utils";
import { IconDownload, IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";

export type GuestStats = {
  total: number;
  active: number;
  upcoming: number;
  repeat: number;
  reachable: number;
  totalSpent: number;
  totalStays: number;
};

export function HotelOwnerGuestsHero({
  hotelName,
  stats,
  loading,
  canExport,
  exportCount,
  lastSyncedLabel,
  onRefresh,
  onExport,
}: {
  hotelName: string;
  stats: GuestStats;
  loading: boolean;
  canExport: boolean;
  exportCount: number;
  lastSyncedLabel: string;
  onRefresh: () => void;
  onExport: () => void;
}) {
  const repeatRate = stats.total > 0 ? Math.round((stats.repeat / stats.total) * 100) : 0;
  const avgSpend = stats.total > 0 ? Math.round(stats.totalSpent / stats.total) : 0;

  return (
    <section className="ho-hero">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0 max-w-xl">
          <span className="ho-hero-eyebrow">
            <span className="ho-hero-dot" />
            Guest CRM · {hotelName || "Hotel OS"}
          </span>
          <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Guest directory
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            Unified profiles from active stays, upcoming bookings, and settled bills. Reach repeat guests on WhatsApp in one tap.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExport}
              disabled={!canExport}
              className="ho-hero-btn gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconDownload className="h-4 w-4" />
              Export CSV{exportCount > 0 ? ` (${exportCount})` : ""}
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

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:min-w-[540px]">
          <div className="ho-hero-tile">
            <p className="ho-hero-tile-label">Total guests</p>
            <p className="ho-hero-tile-val">{stats.total}</p>
            <p className="ho-hero-tile-sub">
              {stats.reachable} with mobile
            </p>
          </div>
          <div className="ho-hero-tile">
            <p className="ho-hero-tile-label">Staying now</p>
            <p className="ho-hero-tile-val flex items-center gap-2">
              {stats.active}
              {stats.active > 0 ? (
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.22)]" />
              ) : null}
            </p>
            <p className="ho-hero-tile-sub">Active in-house</p>
          </div>
          <div className="ho-hero-tile">
            <p className="ho-hero-tile-label">Upcoming</p>
            <p className="ho-hero-tile-val">{stats.upcoming}</p>
            <p className="ho-hero-tile-sub">{repeatRate}% repeat rate</p>
          </div>
          <div className="ho-hero-tile">
            <p className="ho-hero-tile-label">Total spend</p>
            <p className="ho-hero-tile-val">{formatInr(stats.totalSpent)}</p>
            <p className="ho-hero-tile-sub">Avg {formatInr(avgSpend)} / guest</p>
          </div>
        </div>
      </div>
    </section>
  );
}
