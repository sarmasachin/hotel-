"use client";

import { formatSheetDate } from "@/lib/hotel-booking-dates";
import { formatHotelBookingSource } from "@/lib/hotel-booking-options";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

export type HotelTodayDesk = {
  arrivals: {
    bookingId: string;
    roomLabel: string;
    guestName: string;
    checkIn: string;
    checkOut: string;
    bookingSource?: "direct" | "travel_agent";
    agentName?: string;
    manualRate?: number;
    canCheckIn: boolean;
    blockReason: string;
  }[];
  departures: {
    roomToken: string;
    roomLabel: string;
    guestNameMasked: string;
    checkOutAt: string;
  }[];
};

export function HotelOwnerTodayDesk({
  desk,
  onOpenBooking,
  onOpenStays,
}: {
  desk: HotelTodayDesk;
  onOpenBooking: () => void;
  onOpenStays: () => void;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="ho-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">Today’s arrivals</h2>
          <button type="button" onClick={onOpenBooking} className="text-sm font-semibold text-[#7c5cfc]">
            Room booking
          </button>
        </div>
        {desk.arrivals.length === 0 ? (
          <p className="mt-3 text-sm text-[#8b93a7]">No booking is due to arrive today.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {desk.arrivals.map((arrival) => (
              <li key={arrival.bookingId} className="rounded-xl border border-[#eceef5] px-3 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{arrival.roomLabel}</p>
                    <p className="mt-1 text-sm text-[#5d6578]">{arrival.guestName}</p>
                    <p className="mt-1 text-xs text-[#8b93a7]">
                      {formatHotelBookingSource(arrival.bookingSource, arrival.agentName)} · {formatSheetDate(arrival.checkIn)} to {formatSheetDate(arrival.checkOut)}
                      {arrival.manualRate ? ` · ₹${arrival.manualRate}/night` : ""}
                    </p>
                  </div>
                  <HoPill tone={arrival.canCheckIn ? "ok" : "warn"}>{arrival.canCheckIn ? "Ready" : "Wait"}</HoPill>
                </div>
                {arrival.blockReason ? <p className="mt-2 text-xs text-[#c48412]">{arrival.blockReason}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ho-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">Today’s departures</h2>
          <button type="button" onClick={onOpenStays} className="text-sm font-semibold text-[#7c5cfc]">
            Stays
          </button>
        </div>
        {desk.departures.length === 0 ? (
          <p className="mt-3 text-sm text-[#8b93a7]">No occupied room is due to check out today.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {desk.departures.map((departure) => (
              <li key={departure.roomToken} className="rounded-xl border border-[#eceef5] px-3 py-3">
                <p className="font-semibold">{departure.roomLabel}</p>
                <p className="mt-1 text-sm text-[#5d6578]">{departure.guestNameMasked}</p>
                <p className="mt-1 text-xs text-[#8b93a7]">Checkout due today</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
