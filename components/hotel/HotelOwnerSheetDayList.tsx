"use client";

import { formatSheetDate } from "@/lib/hotel-booking-dates";
import {
  cellKind,
  type SheetBooking,
  type SheetRoom,
} from "@/components/hotel/HotelOwnerSheetGrid";
import { type BookingCheckInTarget } from "@/components/hotel/HotelOwnerBookingCheckIn";
import { HotelOwnerBookingCard } from "@/components/hotel/HotelOwnerBookingCard";
import { hkMeta } from "@/components/hotel/hotel-sheet-utils";
import { HoEmpty, HoPill } from "@/components/hotel/HotelOwnerUi";

type DayRow = {
  room: SheetRoom;
  cell: ReturnType<typeof cellKind>;
};

export function HotelOwnerSheetDayList({
  slug,
  hotelName,
  selectedDay,
  dayRows,
  today,
  busy,
  onCreate,
  onDetails,
  onEdit,
  onConfirm,
  onCancelBooking,
  onCheckIn,
}: {
  slug: string;
  hotelName?: string;
  selectedDay: string;
  dayRows: DayRow[];
  today: string;
  busy: boolean;
  onCreate: (roomToken: string, day: string) => void;
  onDetails: (booking: SheetBooking) => void;
  onEdit: (booking: SheetBooking) => void;
  onConfirm: (booking: SheetBooking) => void;
  onCancelBooking: (booking: SheetBooking) => void;
  onCheckIn: (target: BookingCheckInTarget) => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2 px-1">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-[#13162b]">
            {formatSheetDate(selectedDay)}
          </h3>
          <p className="text-xs text-[#64748b]">
            Room-by-room availability, check-ins, and instant actions for this date.
          </p>
        </div>
        <span className="rounded-full border border-[#e2e8f0] bg-white px-3 py-1 text-xs font-semibold text-[#475569]">
          {dayRows.length} room{dayRows.length === 1 ? "" : "s"}
        </span>
      </div>

      {dayRows.length === 0 ? (
        <HoEmpty
          title="No rooms match these filters"
          detail="Try resetting your room type, status, or booking source filter."
        />
      ) : (
        <div className="space-y-3">
          {dayRows.map(({ room, cell }) => {
            if (cell.kind === "booked" && cell.booking) {
              return (
                <HotelOwnerBookingCard
                  key={room.roomToken}
                  slug={slug}
                  hotelName={hotelName}
                  booking={cell.booking}
                  room={room}
                  today={today}
                  busy={busy}
                  onDetails={onDetails}
                  onEdit={onEdit}
                  onConfirm={onConfirm}
                  onCancel={onCancelBooking}
                  onCheckIn={(b, r) =>
                    onCheckIn({
                      id: b.id,
                      roomLabel: r.roomLabel,
                      guestName: b.guestName,
                      guestPhone: b.guestPhone,
                      guestEmail: b.guestEmail || "",
                      checkOut: b.checkOut,
                    })
                  }
                />
              );
            }

            const hk = hkMeta(room.housekeeping);
            const isFree = cell.kind === "available" || cell.kind === "checkout";
            const cardCls =
              cell.kind === "occupied"
                ? "is-occupied"
                : cell.kind === "blocked"
                  ? "is-blocked"
                  : "is-free";

            return (
              <article
                key={room.roomToken}
                className={`ho-book-card ${cardCls} flex flex-wrap items-center justify-between gap-3 p-4 pl-5`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#13162b]">{room.roomLabel}</p>
                    <span className="rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                      {room.roomType}
                    </span>
                    <HoPill tone={hk.pillTone}>HK: {hk.label}</HoPill>
                    {cell.kind === "occupied" ? (
                      <HoPill tone="info">In room</HoPill>
                    ) : cell.kind === "blocked" ? (
                      <HoPill tone="bad">Out of order</HoPill>
                    ) : cell.kind === "checkout" ? (
                      <HoPill tone="warn">Checkout morning</HoPill>
                    ) : (
                      <HoPill tone="ok">Free</HoPill>
                    )}
                  </div>
                  <p className="text-xs text-[#64748b]">
                    {cell.kind === "occupied"
                      ? `Current stay · ${formatSheetDate(room.stayCheckIn)} → ${formatSheetDate(room.stayCheckOut)}`
                      : cell.kind === "blocked"
                        ? "Blocked / maintenance — cannot accept bookings right now."
                        : cell.kind === "checkout"
                          ? "Previous guest checks out this morning — ready for a fresh booking."
                          : "Available to book immediately for this date."}
                  </p>
                </div>

                {isFree ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onCreate(room.roomToken, selectedDay)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#10b981] to-[#059669] px-4 text-xs font-bold text-white shadow-[0_6px_14px_rgba(16,185,129,0.24)] transition hover:opacity-95 disabled:opacity-50"
                  >
                    + Book room
                  </button>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
