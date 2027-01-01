"use client";

import { formatRupee } from "@/lib/format-rupee";
import type { ExecutiveRange, HotelExecutiveData } from "@/lib/hotel-executive-types";
import { IconPrinter } from "@/components/hotel/HotelOwnerBillsIcons";
import { IconDownload, IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";

const RANGES: { key: ExecutiveRange; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "month", label: "This Month" },
];

export function HotelOwnerAnalyticsHero({
  range,
  data,
  loading,
  lastSyncedLabel,
  onRange,
  onRefresh,
  onExport,
  onPrint,
  onOpenGuests,
}: {
  range: ExecutiveRange;
  data: HotelExecutiveData | null;
  loading: boolean;
  lastSyncedLabel: string;
  onRange: (r: ExecutiveRange) => void;
  onRefresh: () => void;
  onExport: () => void;
  onPrint: () => void;
  onOpenGuests?: () => void;
}) {
  return (
    <section className="ho-hero ho-ana-hero space-y-5">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="ho-hero-eyebrow">
              <span className="ho-hero-dot" />
              Executive Insights · IST
            </span>
            <div className="ho-dash-range" role="group" aria-label="Analytics range">
              {RANGES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onRange(item.key)}
                  className={`ho-dash-range-btn ${range === item.key ? "is-active" : ""}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Revenue &amp; performance studio
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            {data
              ? `${data.from} to ${data.to} (${data.periodDays} days)${lastSyncedLabel ? ` · Updated ${lastSyncedLabel}` : ""}`
              : loading
                ? "Syncing executive metrics…"
                : "Select a range to inspect live metrics."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:justify-end">
          <button
            type="button"
            disabled={!data}
            onClick={onExport}
            className="ho-hero-btn gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <IconDownload className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={onPrint}
            className="ho-hero-btn-ghost gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <IconPrinter className="h-4 w-4" />
            Print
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
        <div className="ho-ana-tile is-rev">
          <p className="ho-hero-tile-label">Total revenue</p>
          <p className="ho-hero-tile-val">{formatRupee(data?.totalRevenue || 0)}</p>
          <p className="ho-hero-tile-sub">{data?.billsCount || 0} settled bill{(data?.billsCount || 0) === 1 ? "" : "s"}</p>
        </div>

        <div className="ho-ana-tile">
          <p className="ho-hero-tile-label">ADR</p>
          <p className="ho-hero-tile-val">{formatRupee(data?.adr || 0)}</p>
          <p className="ho-hero-tile-sub">{data?.nightsSold || 0} night{(data?.nightsSold || 0) === 1 ? "" : "s"} sold</p>
        </div>

        <div className="ho-ana-tile">
          <p className="ho-hero-tile-label">RevPAR</p>
          <p className="ho-hero-tile-val">{formatRupee(data?.revpar || 0)}</p>
          <p className="ho-hero-tile-sub">{data?.totalRooms || 0} room inventory</p>
        </div>

        <div className="ho-ana-tile is-gold">
          <p className="ho-hero-tile-label">GST collected</p>
          <p className="ho-hero-tile-val">{formatRupee(data?.gstCollected || 0)}</p>
          <p className="ho-hero-tile-sub">Disc -{formatRupee(data?.discountTotal || 0)}</p>
        </div>

        <button
          type="button"
          onClick={onOpenGuests}
          className="ho-ana-tile is-mint col-span-2 sm:col-span-1"
        >
          <p className="ho-hero-tile-label">Repeat rate</p>
          <p className="ho-hero-tile-val">{data?.repeatGuestPercent || 0}%</p>
          <p className="ho-hero-tile-sub">{data?.repeatGuestsCount || 0} of {data?.totalGuestsCount || 0} guests</p>
        </button>
      </div>
    </section>
  );
}
