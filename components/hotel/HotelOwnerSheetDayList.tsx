"use client";

import { formatSheetDate } from "@/lib/hotel-booking-dates";
import { formatHotelBookingSource, formatHotelMealPlan } from "@/lib/hotel-booking-options";
import {
  cellKind,
  type SheetBooking,
  type SheetRoom,
} from "@/components/hotel/HotelOwnerSheetGrid";
import { type BookingCheckInTarget } from "@/components/hotel/HotelOwnerBookingCheckIn";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

type DayRow = {
  room: SheetRoom;
  cell: ReturnType<typeof cellKind>;
};

export function HotelOwnerSheetDayList({
  selectedDay,
  selectedCell,
  dayRows,
  today,
  busy,
  onCancelBooking,
  onCheckIn,
}: {
  selectedDay: string;
  selectedCell: ReturnType<typeof cellKind> | null;
  dayRows: DayRow[];
  today: string;
  busy: boolean;
  onCancelBooking: (booking: SheetBooking) => void;
  onCheckIn: (target: BookingCheckInTarget) => void;
}) {
  return (
    <section className="ho-card p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">{formatSheetDate(selectedDay)}</h3>
          <p className="mt-1 text-sm text-[#8b93a7]">Rooms booked or occupied on this date.</p>
        </div>
        {selectedCell?.booking ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onCancelBooking(selectedCell.booking!)}
            className="ho-btn-danger"
          >
            Cancel booking
          </button>
        ) : null}
      </div>
      <ul className="mt-4 space-y-3">
        {dayRows.map(({ room, cell }) => (
          <li
            key={room.roomToken}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eceef5] px-4 py-3"
          >
            <div>
              <p className="font-semibold">{room.roomLabel}</p>
              <p className="mt-1 text-sm text-[#8b93a7]">
                {cell.kind === "booked" && cell.booking
                  ? `${cell.booking.guestName} · ${formatHotelBookingSource(cell.booking.bookingSource, cell.booking.agentName)} · ${formatSheetDate(cell.booking.checkIn)} to ${formatSheetDate(cell.booking.checkOut)} · ${cell.booking.persons || 1} person(s) · ${formatHotelMealPlan(cell.booking.mealPlan)}${cell.booking.manualRate ? ` · ₹${cell.booking.manualRate}/night` : ""}${cell.booking.idNote ? ` · ${cell.booking.idNote}` : ""}${cell.booking.advance ? ` · Advance ₹${cell.booking.advance}` : ""}${cell.booking.extraService ? ` · ${cell.booking.extraService}` : ""}`
                  : cell.kind === "occupied"
                    ? `Current stay · ${formatSheetDate(room.stayCheckIn)} to ${formatSheetDate(room.stayCheckOut)}`
                    : cell.kind === "blocked"
                      ? "Out of order"
                      : cell.kind === "checkout"
                        ? "Checkout day · free for a new booking"
                        : "Available"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <HoPill
                tone={
                  cell.kind === "booked"
                    ? "brand"
                    : cell.kind === "occupied"
                      ? "info"
                      : cell.kind === "checkout"
                        ? "warn"
                        : "ok"
                }
              >
                {cell.kind === "booked"
                  ? "Booked"
                  : cell.kind === "occupied"
                    ? "Occupied"
                    : cell.kind === "blocked"
                      ? "OOO"
                      : cell.kind === "checkout"
                        ? "Checkout"
                        : "Available"}
              </HoPill>
              {cell.booking && cell.booking.checkIn <= today && cell.booking.checkOut > today && room.stayPhase !== "active" ? (
                (room.housekeeping || "ready") === "ready" ? (
                  <button
                    type="button"
                    className="ho-btn"
                    onClick={() =>
                      onCheckIn({
                        id: cell.booking!.id,
                        roomLabel: room.roomLabel,
                        guestName: cell.booking!.guestName,
                        guestPhone: cell.booking!.guestPhone,
                        guestEmail: cell.booking!.guestEmail || "",
                        checkOut: cell.booking!.checkOut,
                      })
                    }
                  >
                    Check in
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-[#c48412]">Ready housekeeping before check-in</span>
                )
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
