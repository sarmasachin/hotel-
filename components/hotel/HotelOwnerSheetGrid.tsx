"use client";

import { useState } from "react";
import { formatSheetDay, occupiesNight } from "@/lib/hotel-booking-dates";

export type SheetRoom = {
  room: string;
  roomLabel: string;
  roomType: string;
  roomToken: string;
  stayPhase: string;
  stayCheckIn: string;
  stayCheckOut: string;
  housekeeping?: string;
  roomStatus?: string;
  maxGuests?: number;
  guestNameMasked: string;
};

export type SheetBooking = {
  id: string;
  roomToken: string;
  roomLabel: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  checkIn: string;
  checkOut: string;
  mealPlan: string;
  persons: number;
  extraService: string;
  idNote?: string;
  advance?: number;
  cancelReason?: string;
};

export type SheetCellKind = "available" | "booked" | "occupied" | "checkout" | "blocked";

export function cellKind(room: SheetRoom, bookings: SheetBooking[], day: string): {
  kind: SheetCellKind;
  label: string;
  booking?: SheetBooking;
} {
  const booking = bookings.find((entry) => entry.roomToken === room.roomToken && occupiesNight(entry.checkIn, entry.checkOut, day));
  if (booking) return { kind: "booked", label: booking.guestName, booking };
  if (room.stayCheckIn && occupiesNight(room.stayCheckIn, room.stayCheckOut, day)) {
    return { kind: "occupied", label: room.guestNameMasked || "Stay" };
  }
  if (room.stayCheckOut === day || bookings.some((entry) => entry.roomToken === room.roomToken && entry.checkOut === day)) {
    return { kind: "checkout", label: "Out" };
  }
  if (room.roomStatus === "out_of_order") {
    return { kind: "blocked", label: "OOO" };
  }
  return { kind: "available", label: "Free" };
}

function cellView(cell: ReturnType<typeof cellKind>) {
  if (cell.kind === "booked") {
    return {
      short: "Booked",
      hover: `Booked. ${cell.booking?.guestName || "Guest"} has this room. Not free.`,
    };
  }
  if (cell.kind === "occupied") {
    return { short: "Occupied", hover: "Occupied stay. Guest is in the room. Not free." };
  }
  if (cell.kind === "checkout") {
    return { short: "Checkout", hover: "Checkout day. Not booked. Room is free for a new booking." };
  }
  if (cell.kind === "blocked") {
    return { short: "OOO", hover: "Out of order. This room cannot be booked." };
  }
  return { short: "Free", hover: "Not booked. Room is free." };
}

export function HotelOwnerSheetGrid({
  rooms,
  bookings,
  days,
  today,
  selectedDay,
  selectedToken,
  onSelect,
}: {
  rooms: SheetRoom[];
  bookings: SheetBooking[];
  days: string[];
  today: string;
  selectedDay: string;
  selectedToken: string;
  onSelect: (room: SheetRoom, day: string) => void;
}) {
  const [tip, setTip] = useState<{ text: string; left: number; top: number } | null>(null);

  function showTip(button: HTMLButtonElement, text: string) {
    const box = button.getBoundingClientRect();
    const left = Math.max(8, Math.min(box.left, window.innerWidth - 280));
    const top = box.bottom + 8 + 72 > window.innerHeight ? Math.max(8, box.top - 64) : box.bottom + 8;
    setTip({ text, left, top });
  }

  return (
    <section className="ho-card p-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">Room booking</h3>
          <p className="mt-1 text-sm text-[#8b93a7]">
            Each box says if that room is free, booked, occupied, or checking out. Hover a box for the full line.
          </p>
        </div>
      </div>
      <div className="ho-sheet-legend">
        <div className="ho-sheet-tab is-free">
          <b>Free</b>
          <small>Not booked</small>
        </div>
        <div className="ho-sheet-tab is-booked">
          <b>Booked</b>
          <small>Room taken</small>
        </div>
        <div className="ho-sheet-tab is-occupied">
          <b>Occupied</b>
          <small>Guest staying</small>
        </div>
        <div className="ho-sheet-tab is-checkout">
          <b>Checkout</b>
          <small>Free that morning</small>
        </div>
        <div className="ho-sheet-tab is-blocked">
          <b>OOO</b>
          <small>Out of order</small>
        </div>
      </div>
      <p className="ho-sheet-hover" aria-live="polite">
        {tip?.text || "Hover a date box to see if that room is booked or free."}
      </p>
      <div className="ho-sheet-wrap mt-3">
        <table className="ho-sheet">
          <thead>
            <tr>
              <th className="ho-sheet-room">Room</th>
              {days.map((day) => (
                <th key={day} className={day === today ? "ho-sheet-today" : undefined}>
                  {formatSheetDay(day)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => (
              <tr key={room.roomToken}>
                <td className="ho-sheet-room">
                  <p className="font-semibold">{room.roomLabel}</p>
                  <p className="text-xs text-[#8b93a7]">{room.roomType}</p>
                </td>
                {days.map((day) => {
                  const cell = cellKind(room, bookings, day);
                  const view = cellView(cell);
                  const selected = selectedDay === day && selectedToken === room.roomToken;
                  const tipText = `${room.roomLabel} · ${formatSheetDay(day)}: ${view.hover}`;
                  return (
                    <td key={`${room.roomToken}-${day}`}>
                      <button
                        type="button"
                        onClick={() => onSelect(room, day)}
                        onMouseEnter={(event) => showTip(event.currentTarget, tipText)}
                        onMouseLeave={() => setTip(null)}
                        onFocus={(event) => showTip(event.currentTarget, tipText)}
                        onBlur={() => setTip(null)}
                        className={`ho-sheet-cell ${cell.kind === "booked" ? "is-booked" : ""} ${
                          cell.kind === "occupied" ? "is-occupied" : ""
                        } ${cell.kind === "checkout" ? "is-checkout" : ""} ${
                          cell.kind === "blocked" ? "is-blocked" : ""
                        } ${selected ? "is-selected" : ""}`}
                        title={tipText}
                        aria-label={tipText}
                      >
                        {view.short}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tip ? (
        <div className="ho-sheet-tip" style={{ left: tip.left, top: tip.top }} role="tooltip">
          {tip.text}
        </div>
      ) : null}
      <p className="mt-3 text-xs text-[#8b93a7]">Checkout morning frees the room, so a new booking can start on the checkout date.</p>
    </section>
  );
}
