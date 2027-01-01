"use client";

import { formatRupee } from "@/lib/format-rupee";
import type { ExecutiveRange } from "@/lib/hotel-executive-types";

const RANGES: { key: ExecutiveRange; label: string }[] = [
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "month", label: "Month" },
];

export function HotelOwnerDashboardHero({
  hotelName,
  range,
  totalRevenueToday,
  roomSettledToday,
  roomServiceToday,
  activeRooms,
  totalRooms,
  occupancyPercent,
  openFolio,
  adr,
  revpar,
  repeatGuestPercent,
  repeatGuestsCount,
  onRange,
  onBookRoom,
  onOpenStays,
  onOpenBills,
  onOpenRooms,
  onOpenGuests,
  onOpenAnalytics,
}: {
  hotelName: string;
  range: ExecutiveRange;
  totalRevenueToday: number;
  roomSettledToday: number;
  roomServiceToday: number;
  activeRooms: number;
  totalRooms: number;
  occupancyPercent: number;
  openFolio: number;
  adr: number;
  revpar: number;
  repeatGuestPercent: number;
  repeatGuestsCount: number;
  onRange: (next: ExecutiveRange) => void;
  onBookRoom: () => void;
  onOpenStays: () => void;
  onOpenBills: () => void;
  onOpenRooms?: () => void;
  onOpenGuests?: () => void;
  onOpenAnalytics: () => void;
}) {
  return (
    <section className="ho-hero ho-dash-hero space-y-5">
      {/* Row 1: Eyebrow + Range Switcher | Big Revenue + All Action Buttons on ONE clean line */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="ho-hero-eyebrow">
              <span className="ho-hero-dot" />
              Live · {hotelName || "Hotel OS"}
            </span>
            <div className="ho-dash-range" role="group" aria-label="Dashboard range">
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

          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#c7d2fe]">
            Today’s total revenue (IST)
          </p>
          <p className="ho-hero-amount">{formatRupee(totalRevenueToday)}</p>
          <p className="mt-1.5 text-xs text-slate-300">
            Room settled {formatRupee(roomSettledToday)} · Room service {formatRupee(roomServiceToday)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:justify-end">
          <button type="button" onClick={onBookRoom} className="ho-hero-btn whitespace-nowrap">
            + Book room
          </button>
          <button type="button" onClick={onOpenStays} className="ho-hero-btn-ghost whitespace-nowrap">
            Stays
          </button>
          <button type="button" onClick={onOpenBills} className="ho-hero-btn-ghost whitespace-nowrap">
            Bills
          </button>
          {onOpenRooms ? (
            <button type="button" onClick={onOpenRooms} className="ho-hero-btn-ghost whitespace-nowrap">
              Rooms
            </button>
          ) : null}
          <button type="button" onClick={onOpenAnalytics} className="ho-hero-btn-ghost whitespace-nowrap">
            Analytics →
          </button>
        </div>
      </div>

      {/* Row 2: Full-width balanced 5-column KPI glass tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="ho-dash-tile">
          <p className="ho-hero-tile-label">Occupancy</p>
          <p className="ho-hero-tile-val">{occupancyPercent}%</p>
          <p className="ho-hero-tile-sub">{activeRooms} / {totalRooms} rooms occupied</p>
        </div>

        <div className="ho-dash-tile">
          <p className="ho-hero-tile-label">ADR</p>
          <p className="ho-hero-tile-val">{formatRupee(adr)}</p>
          <p className="ho-hero-tile-sub">Average daily rate</p>
        </div>

        <div className="ho-dash-tile">
          <p className="ho-hero-tile-label">RevPAR</p>
          <p className="ho-hero-tile-val">{formatRupee(revpar)}</p>
          <p className="ho-hero-tile-sub">Per available room</p>
        </div>

        <button type="button" onClick={onOpenBills} className="ho-dash-tile is-gold">
          <p className="ho-hero-tile-label">Pending folio</p>
          <p className="ho-hero-tile-val">{formatRupee(openFolio)}</p>
          <p className="ho-hero-tile-sub">Open stay balances</p>
        </button>

        <button
          type="button"
          onClick={onOpenGuests || onOpenAnalytics}
          className="ho-dash-tile is-mint col-span-2 sm:col-span-1"
        >
          <p className="ho-hero-tile-label">Repeat rate</p>
          <p className="ho-hero-tile-val">{repeatGuestPercent}%</p>
          <p className="ho-hero-tile-sub">{repeatGuestsCount} repeat guest{repeatGuestsCount === 1 ? "" : "s"}</p>
        </button>
      </div>
    </section>
  );
}
