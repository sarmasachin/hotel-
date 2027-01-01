"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { formatSheetDate, formatSheetDay, occupiesNight } from "@/lib/hotel-booking-dates";
import { formatHotelBookingSource, formatHotelMealPlan } from "@/lib/hotel-booking-options";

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
  bookingSource?: "direct" | "travel_agent";
  agentName?: string;
  manualRate?: number;
  cancelReason?: string;
  confirmedAt?: number | null;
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

function isWeekendDay(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 5 || dow === 6;
}

function firstName(name?: string) {
  const clean = String(name || "").trim();
  if (!clean) return "";
  return clean.split(/\s+/)[0].slice(0, 12);
}

function cellView(cell: ReturnType<typeof cellKind>) {
  if (cell.kind === "booked" && cell.booking) {
    const b = cell.booking;
    return {
      short: "Booked",
      sub: firstName(b.guestName),
      hover: `${b.guestName} · ${formatHotelBookingSource(b.bookingSource, b.agentName)} · ${formatSheetDate(b.checkIn)} → ${formatSheetDate(b.checkOut)} · ${b.persons || 1} guest(s) · ${formatHotelMealPlan(b.mealPlan)}${b.manualRate ? ` · ₹${b.manualRate}/night` : ""}${b.advance ? ` · Adv ₹${b.advance}` : ""}`,
    };
  }
  if (cell.kind === "occupied") {
    return { short: "Occupied", sub: "In room", hover: "Guest is currently staying in this room." };
  }
  if (cell.kind === "checkout") {
    return { short: "Out", sub: "Free today", hover: "Checkout morning — room is free for a new booking." };
  }
  if (cell.kind === "blocked") {
    return { short: "OOO", sub: "Blocked", hover: "Out of order. This room cannot be booked." };
  }
  return { short: "Free", sub: "+ Book", hover: "Room is free. Click to create a booking." };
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
  const [tip, setTip] = useState<{ title: string; detail: string; left: number; top: number } | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = tipRef.current;
    if (!el || !tip) return;
    el.style.left = `${tip.left}px`;
    el.style.top = `${tip.top}px`;
  }, [tip]);

  function showTip(button: HTMLButtonElement, title: string, detail: string) {
    const box = button.getBoundingClientRect();
    const left = Math.max(10, Math.min(box.left, window.innerWidth - 284));
    const top = box.bottom + 8 + 76 > window.innerHeight ? Math.max(10, box.top - 72) : box.bottom + 8;
    setTip({ title, detail, left, top });
  }

  const counts = { available: 0, booked: 0, occupied: 0, checkout: 0, blocked: 0 };
  for (const room of rooms) {
    const kind = cellKind(room, bookings, selectedDay).kind;
    counts[kind] += 1;
  }

  const legend = [
    { key: "free", cls: "is-free", label: "Free", hint: "Available", count: counts.available },
    { key: "booked", cls: "is-booked", label: "Booked", hint: "Reserved", count: counts.booked },
    { key: "occupied", cls: "is-occupied", label: "Occupied", hint: "In room", count: counts.occupied },
    { key: "checkout", cls: "is-checkout", label: "Checkout", hint: "Free morning", count: counts.checkout },
    { key: "blocked", cls: "is-blocked", label: "OOO", hint: "Out of order", count: counts.blocked },
  ];

  return (
    <section className="ho-card p-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">Availability calendar</h3>
          <p className="mt-0.5 text-xs text-[#64748b]">
            Counts shown for <span className="font-semibold text-[#13162b]">{formatSheetDate(selectedDay)}</span>. Click any box to book or edit.
          </p>
        </div>
        <p className="text-xs font-semibold text-[#64748b]">{rooms.length} room(s) · 14-day view</p>
      </div>

      <div className="ho-sheet-legend">
        {legend.map((item) => (
          <div key={item.key} className={`ho-sheet-tab ${item.cls}`}>
            <span className="ho-sheet-tab-left">
              <b>{item.label}</b>
              <small>{item.hint}</small>
            </span>
            <span className="ho-sheet-count">{item.count}</span>
          </div>
        ))}
      </div>

      <div className="ho-sheet-wrap">
        <table className="ho-sheet">
          <thead>
            <tr>
              <th className="ho-sheet-room">Room</th>
              {days.map((day) => {
                const weekend = isWeekendDay(day);
                const isToday = day === today;
                return (
                  <th key={day} className={isToday ? "ho-sheet-today" : weekend ? "is-weekend" : undefined}>
                    {formatSheetDay(day)}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => (
              <tr key={room.roomToken}>
                <td className="ho-sheet-room">
                  <p className="text-sm font-bold text-[#13162b]">{room.roomLabel}</p>
                  <p className="text-[11px] font-medium text-[#64748b]">{room.roomType}</p>
                </td>
                {days.map((day) => {
                  const cell = cellKind(room, bookings, day);
                  const view = cellView(cell);
                  const selected = selectedDay === day && selectedToken === room.roomToken;
                  const weekend = isWeekendDay(day);
                  const tipTitle = `${room.roomLabel} · ${formatSheetDay(day)}`;
                  return (
                    <td key={`${room.roomToken}-${day}`}>
                      <button
                        type="button"
                        onClick={() => onSelect(room, day)}
                        onMouseEnter={(event) => showTip(event.currentTarget, tipTitle, view.hover)}
                        onMouseLeave={() => setTip(null)}
                        onFocus={(event) => showTip(event.currentTarget, tipTitle, view.hover)}
                        onBlur={() => setTip(null)}
                        className={`ho-sheet-cell ${weekend ? "is-weekend" : ""} ${
                          cell.kind === "booked" ? "is-booked" : ""
                        } ${cell.kind === "occupied" ? "is-occupied" : ""} ${
                          cell.kind === "checkout" ? "is-checkout" : ""
                        } ${cell.kind === "blocked" ? "is-blocked" : ""} ${selected ? "is-selected" : ""}`}
                        aria-label={`${tipTitle}: ${view.hover}`}
                      >
                        <span>{view.short}</span>
                        {view.sub ? <small>{view.sub}</small> : null}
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
        <div ref={tipRef} className="ho-sheet-tip" role="tooltip">
          <p className="font-bold text-white">{tip.title}</p>
          <p className="mt-0.5 text-[#cbd5e1]">{tip.detail}</p>
        </div>
      ) : null}
    </section>
  );
}
