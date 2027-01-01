"use client";

import { formatBillInr, type BillKpis } from "@/components/hotel/hotel-bills-utils";
import { IconArrowUpRight, IconPercent } from "@/components/hotel/HotelOwnerBillsIcons";
import { IconDownload, IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";

export function HotelOwnerBillsHero({
  hotelName,
  kpis,
  dateRangeLabel,
  loading,
  canExport,
  exportCount,
  lastSyncedLabel,
  onRefresh,
  onExport,
  onOpenGst,
  onOpenStays,
}: {
  hotelName: string;
  kpis: BillKpis;
  dateRangeLabel: string;
  loading: boolean;
  canExport: boolean;
  exportCount: number;
  lastSyncedLabel: string;
  onRefresh: () => void;
  onExport: () => void;
  onOpenGst: () => void;
  onOpenStays: () => void;
}) {
  return (
    <section className="ho-hero ho-bills-hero">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0 max-w-xl">
          <span className="ho-hero-eyebrow">
            <span className="ho-hero-dot" />
            Billing &amp; Collections · {hotelName || "Hotel OS"}
          </span>
          <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Bills &amp; Invoice Ledger
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            Track live stay balances, preview GST invoices, reconcile UPI/Cash/Card collections, and share signed PDF bills in one tap.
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
            <button type="button" onClick={onOpenGst} className="ho-hero-btn-ghost gap-2">
              <IconPercent className="h-4 w-4" />
              GST Summary
            </button>
            <button type="button" onClick={onOpenStays} className="ho-hero-btn-ghost gap-1.5">
              Open Stays
              <IconArrowUpRight className="h-3.5 w-3.5" />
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

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:min-w-[580px]">
          <div className="ho-bills-hero-tile is-due">
            <p className="ho-hero-tile-label">Pending due</p>
            <p className="ho-hero-tile-val flex items-center gap-2">
              {formatBillInr(kpis.openDue)}
              {kpis.openCount > 0 ? (
                <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.22)]" />
              ) : null}
            </p>
            <p className="ho-hero-tile-sub">
              {kpis.openCount} open stay{kpis.openCount === 1 ? "" : "s"}
            </p>
          </div>

          <div className="ho-bills-hero-tile is-today">
            <p className="ho-hero-tile-label">Collected today</p>
            <p className="ho-hero-tile-val">{formatBillInr(kpis.todayCollected)}</p>
            <p className="ho-hero-tile-sub">
              {kpis.todayCount} settled bill{kpis.todayCount === 1 ? "" : "s"}
            </p>
          </div>

          <div className="ho-bills-hero-tile">
            <p className="ho-hero-tile-label">Settled revenue</p>
            <p className="ho-hero-tile-val">{formatBillInr(kpis.archivedRevenue)}</p>
            <p className="ho-hero-tile-sub">
              {kpis.archivedCount} bill{kpis.archivedCount === 1 ? "" : "s"} · Avg {formatBillInr(kpis.avgBill)}
            </p>
          </div>

          <div className="ho-bills-hero-tile">
            <p className="ho-hero-tile-label">GST collected</p>
            <p className="ho-hero-tile-val">{formatBillInr(kpis.taxTotal)}</p>
            <p className="ho-hero-tile-sub">
              {kpis.discountTotal > 0 ? `Disc -${formatBillInr(kpis.discountTotal)}` : dateRangeLabel}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
