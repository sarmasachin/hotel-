"use client";

import { formatRupee } from "@/lib/format-rupee";

export function HotelOwnerDashboardHero({
  hotelName,
  totalRevenueToday,
  roomSettledToday,
  roomServiceToday,
  activeRooms,
  totalRooms,
  occupancyPercent,
  openFolio,
  onBookRoom,
  onOpenStays,
  onOpenBills,
  onOpenAnalytics,
}: {
  hotelName: string;
  totalRevenueToday: number;
  roomSettledToday: number;
  roomServiceToday: number;
  activeRooms: number;
  totalRooms: number;
  occupancyPercent: number;
  openFolio: number;
  onBookRoom: () => void;
  onOpenStays: () => void;
  onOpenBills: () => void;
  onOpenAnalytics: () => void;
}) {
  return (
    <section className="ho-hero">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <span className="ho-hero-eyebrow">
            <span className="ho-hero-dot" />
            Live · {hotelName || "Hotel OS"}
          </span>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#c7d2fe]">
            Today’s total revenue (IST)
          </p>
          <p className="ho-hero-amount">{formatRupee(totalRevenueToday)}</p>
          <p className="mt-2 text-xs text-slate-300">
            Room settled {formatRupee(roomSettledToday)} · Room service {formatRupee(roomServiceToday)}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" onClick={onBookRoom} className="ho-hero-btn">
              + Book room
            </button>
            <button type="button" onClick={onOpenStays} className="ho-hero-btn-ghost">
              Check-in / Stays
            </button>
            <button type="button" onClick={onOpenBills} className="ho-hero-btn-ghost">
              Open bills
            </button>
            <button type="button" onClick={onOpenAnalytics} className="ho-hero-btn-ghost">
              Full analytics →
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 xl:min-w-[460px]">
          <div className="ho-hero-tile">
            <p className="ho-hero-tile-label">Occupancy</p>
            <p className="ho-hero-tile-val">{occupancyPercent}%</p>
            <p className="ho-hero-tile-sub">
              {activeRooms} / {totalRooms} rooms occupied
            </p>
          </div>
          <div className="ho-hero-tile">
            <p className="ho-hero-tile-label">Pending folio</p>
            <p className="ho-hero-tile-val">{formatRupee(openFolio)}</p>
            <p className="ho-hero-tile-sub">To collect on checkout</p>
          </div>
          <div className="ho-hero-tile">
            <p className="ho-hero-tile-label">Vacant ready</p>
            <p className="ho-hero-tile-val">{Math.max(0, totalRooms - activeRooms)}</p>
            <p className="ho-hero-tile-sub">Available rooms</p>
          </div>
        </div>
      </div>
    </section>
  );
}
