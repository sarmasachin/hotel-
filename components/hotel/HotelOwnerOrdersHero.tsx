"use client";

import { formatHotelRupee } from "@/lib/demo-hotel";
import { IconDownload, IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";

export function HotelOwnerOrdersHero({
  hotelName,
  activeCount,
  readyCount,
  servedCount,
  totalValue,
  requestsCount,
  activeFilter,
  loading,
  canExport,
  onFilter,
  onRefresh,
  onExport,
}: {
  hotelName: string;
  activeCount: number;
  readyCount: number;
  servedCount: number;
  totalValue: number;
  requestsCount: number;
  activeFilter: "active" | "ready" | "served";
  loading: boolean;
  canExport: boolean;
  onFilter: (next: "active" | "ready" | "served") => void;
  onRefresh: () => void;
  onExport: () => void;
}) {
  return (
    <section className="ho-hero ho-ord-hero space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="ho-hero-eyebrow">
              <span className="ho-hero-dot" />
              Kitchen &amp; Dining · {hotelName || "Hotel OS"}
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-emerald-200">
              Auto-sync 4s
            </span>
          </div>
          <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Live order command board
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Room service, dining tables, takeaway, and delivery tickets — track prep stages and settle bills in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            disabled={!canExport}
            onClick={onExport}
            className="ho-hero-btn gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <IconDownload className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="ho-hero-btn-ghost gap-2 whitespace-nowrap disabled:opacity-60"
          >
            <IconRefresh className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Syncing…" : "Refresh board"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onFilter("active")}
          className={`ho-ord-tile is-warn ${activeFilter === "active" ? "is-active-filter" : ""}`}
        >
          <p className="ho-hero-tile-label">Active queue</p>
          <p className="ho-hero-tile-val flex items-center gap-2">
            {activeCount}
            {activeCount > 0 ? (
              <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.22)]" />
            ) : null}
          </p>
          <p className="ho-hero-tile-sub">Received &amp; preparing</p>
        </button>

        <button
          type="button"
          onClick={() => onFilter("ready")}
          className={`ho-ord-tile is-ready ${activeFilter === "ready" ? "is-active-filter" : ""}`}
        >
          <p className="ho-hero-tile-label">Ready to serve</p>
          <p className="ho-hero-tile-val flex items-center gap-2">
            {readyCount}
            {readyCount > 0 ? (
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.22)]" />
            ) : null}
          </p>
          <p className="ho-hero-tile-sub">Waiting runner</p>
        </button>

        <button
          type="button"
          onClick={() => onFilter("served")}
          className={`ho-ord-tile ${activeFilter === "served" ? "is-active-filter" : ""}`}
        >
          <p className="ho-hero-tile-label">Served</p>
          <p className="ho-hero-tile-val">{servedCount}</p>
          <p className="ho-hero-tile-sub">Completed tickets</p>
        </button>

        <div className="ho-ord-tile">
          <p className="ho-hero-tile-label">
            {requestsCount > 0 ? "Table requests" : "Board value"}
          </p>
          <p className="ho-hero-tile-val">
            {requestsCount > 0 ? requestsCount : formatHotelRupee(totalValue)}
          </p>
          <p className="ho-hero-tile-sub">
            {requestsCount > 0 ? "Waiter / bill calls" : "Current filter scope"}
          </p>
        </div>
      </div>
    </section>
  );
}
