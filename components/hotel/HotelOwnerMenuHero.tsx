"use client";

import { formatHotelRupee } from "@/lib/demo-hotel";
import { IconDownload, IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";

export type MenuKpis = {
  total: number;
  available: number;
  soldOut: number;
  categoriesCount: number;
  avgPrice: number;
};

export function HotelOwnerMenuHero({
  kpis,
  loading,
  showAdd,
  showCategories,
  canExport,
  onToggleAdd,
  onToggleCategories,
  onExport,
  onRefresh,
  onFilterAvailable,
  onFilterSoldOut,
}: {
  kpis: MenuKpis;
  loading: boolean;
  showAdd: boolean;
  showCategories: boolean;
  canExport: boolean;
  onToggleAdd: () => void;
  onToggleCategories: () => void;
  onExport: () => void;
  onRefresh: () => void;
  onFilterAvailable: () => void;
  onFilterSoldOut: () => void;
}) {
  return (
    <section className="ho-hero ho-menu-hero space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <span className="ho-hero-eyebrow">
            <span className="ho-hero-dot" />
            Culinary Menu Studio · Guest QR
          </span>
          <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Room service &amp; dining menu
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Manage dishes, photos, categories, portion sizes, live pricing, and instant sold-out availability synced to every QR menu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:justify-end">
          <button type="button" onClick={onToggleAdd} className="ho-hero-btn whitespace-nowrap">
            {showAdd ? "× Close form" : "+ Add dish"}
          </button>
          <button type="button" onClick={onToggleCategories} className="ho-hero-btn-ghost whitespace-nowrap">
            {showCategories ? "Hide categories" : "Categories"}
          </button>
          <button
            type="button"
            disabled={!canExport}
            onClick={onExport}
            className="ho-hero-btn-ghost gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <IconDownload className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="ho-hero-btn-ghost gap-1.5 whitespace-nowrap disabled:opacity-60"
          >
            <IconRefresh className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Syncing…" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="ho-menu-tile">
          <p className="ho-hero-tile-label">Total dishes</p>
          <p className="ho-hero-tile-val">{kpis.total}</p>
          <p className="ho-hero-tile-sub">On QR menu</p>
        </div>

        <button type="button" onClick={onFilterAvailable} className="ho-menu-tile is-ok">
          <p className="ho-hero-tile-label">Available</p>
          <p className="ho-hero-tile-val flex items-center gap-2">
            {kpis.available}
            {kpis.available > 0 ? (
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.22)]" />
            ) : null}
          </p>
          <p className="ho-hero-tile-sub">Live to order</p>
        </button>

        <button type="button" onClick={onFilterSoldOut} className="ho-menu-tile is-sold">
          <p className="ho-hero-tile-label">Sold out</p>
          <p className="ho-hero-tile-val flex items-center gap-2">
            {kpis.soldOut}
            {kpis.soldOut > 0 ? (
              <span className="h-2 w-2 rounded-full bg-red-400 shadow-[0_0_0_4px_rgba(248,113,113,0.22)]" />
            ) : null}
          </p>
          <p className="ho-hero-tile-sub">Needs restock</p>
        </button>

        <div className="ho-menu-tile">
          <p className="ho-hero-tile-label">Categories</p>
          <p className="ho-hero-tile-val">{kpis.categoriesCount}</p>
          <p className="ho-hero-tile-sub">Menu sections</p>
        </div>

        <div className="ho-menu-tile is-price col-span-2 sm:col-span-1">
          <p className="ho-hero-tile-label">Avg price</p>
          <p className="ho-hero-tile-val">{formatHotelRupee(kpis.avgPrice)}</p>
          <p className="ho-hero-tile-sub">Per dish</p>
        </div>
      </div>
    </section>
  );
}
