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
  if (room.roomStatus === "out_of_order") return { kind: "blocked", label: "OOO" };
  return { kind: "available", label: "Free" };
}

function isWeekendDay(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 5 || dow === 6;
}

function dayParts(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    dow: new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(dt),
    num: String(d),
    mon: new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(dt),
  };
}

function roomCode(label: string) {
  const match = (label || "").match(/\d+[A-Za-z]?/);
  return match ? match[0] : (label || "RM").slice(0, 3).toUpperCase();
}

function firstName(name?: string) {
  const clean = String(name || "").trim();
  return clean ? clean.split(/\s+/)[0].slice(0, 12) : "";
}

function hkDotClass(hk?: string) {
  const val = (hk || "ready").toLowerCase();
  if (val === "dirty") return "ho-sheet-hk-dot is-dirty";
  if (val === "cleaning") return "ho-sheet-hk-dot is-cleaning";
  return "ho-sheet-hk-dot";
}

function cellHoverText(cell: ReturnType<typeof cellKind>) {
  if (cell.kind === "booked" && cell.booking) {
    const b = cell.booking;
    const mailNote = b.confirmedAt ? "Confirmed" : "Pending confirmation mail";
    return `${b.guestName} · ${mailNote} · ${formatHotelBookingSource(b.bookingSource, b.agentName)} · ${formatSheetDate(b.checkIn)} → ${formatSheetDate(b.checkOut)} · ${b.persons || 1} guest(s) · ${formatHotelMealPlan(b.mealPlan)}${b.manualRate ? ` · ₹${b.manualRate}/night` : ""}${b.advance ? ` · Adv ₹${b.advance}` : ""}`;
  }
  if (cell.kind === "occupied") return "Guest is currently staying in this room.";
  if (cell.kind === "checkout") return "Checkout morning — room is free for a new booking.";
  if (cell.kind === "blocked") return "Out of order. This room cannot be booked.";
  return "Room is free. Click to create a booking.";
}

export function HotelOwnerSheetGrid({
  rooms,
  allRoomsCount,
  bookings,
  days,
  today,
  selectedDay,
  selectedToken,
  activeStatus = "all",
  onFilterStatus,
  onSelect,
}: {
  rooms: SheetRoom[];
  allRoomsCount?: number;
  bookings: SheetBooking[];
  days: string[];
  today: string;
  selectedDay: string;
  selectedToken: string;
  activeStatus?: SheetCellKind | "all";
  onFilterStatus?: (next: SheetCellKind | "all") => void;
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
    const left = Math.max(10, Math.min(box.left, window.innerWidth - 294));
    const top = box.bottom + 8 + 80 > window.innerHeight ? Math.max(10, box.top - 78) : box.bottom + 8;
    setTip({ title, detail, left, top });
  }

  const counts = { available: 0, booked: 0, occupied: 0, checkout: 0, blocked: 0 };
  for (const room of rooms) counts[cellKind(room, bookings, selectedDay).kind] += 1;

  const legend: { key: SheetCellKind; cls: string; label: string; hint: string; count: number }[] = [
    { key: "available", cls: "is-free", label: "Free", hint: "Ready to book", count: counts.available },
    { key: "booked", cls: "is-booked", label: "Booked", hint: "Amber = pending", count: counts.booked },
    { key: "occupied", cls: "is-occupied", label: "Occupied", hint: "In house", count: counts.occupied },
    { key: "checkout", cls: "is-checkout", label: "Checkout", hint: "Free morning", count: counts.checkout },
    { key: "blocked", cls: "is-blocked", label: "OOO", hint: "Maintenance", count: counts.blocked },
  ];

  const dayOccupancy = days.map((day) => {
    let used = 0;
    for (const room of rooms) {
      const k = cellKind(room, bookings, day).kind;
      if (k === "booked" || k === "occupied") used += 1;
    }
    return { day, used, total: rooms.length };
  });

  return (
    <section className="ho-tc-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="ho-tc-title">Availability tape chart</h3>
          <p className="mt-0.5 text-xs text-[#64748b]">
            Live snapshot for <span className="font-bold text-[#13162b]">{formatSheetDate(selectedDay)}</span> · Hover any free date to book, click a booking to inspect.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="ho-tc-pill">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
            Today
          </span>
          <span className="ho-tc-pill">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" aria-hidden />
            Fri–Sat weekend
          </span>
          <span className="ho-tc-pill">
            {rooms.length}
            {allRoomsCount && allRoomsCount !== rooms.length ? ` / ${allRoomsCount}` : ""} room{rooms.length === 1 ? "" : "s"} · {days.length}d
          </span>
        </div>
      </div>

      <div className="ho-sheet-legend">
        {legend.map((item) => {
          const isActive = activeStatus === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onFilterStatus?.(isActive ? "all" : item.key)}
              className={`ho-sheet-tab ${item.cls} ${isActive ? "is-active" : ""}`}
            >
              <span className="ho-sheet-tab-left">
                <b>{item.label}</b>
                <small>{item.hint}</small>
              </span>
              <span className="ho-sheet-count">{item.count}</span>
            </button>
          );
        })}
      </div>

      <div className="ho-sheet-wrap">
        <table className="ho-sheet">
          <thead>
            <tr>
              <th className="ho-sheet-room">Room inventory</th>
              {days.map((day) => {
                const parts = dayParts(day);
                const weekend = isWeekendDay(day);
                const isToday = day === today;
                return (
                  <th key={day} className={isToday ? "ho-sheet-today" : weekend ? "is-weekend" : undefined}>
                    <span className="ho-tc-dow">{isToday ? "Today" : parts.dow}</span>
                    <span className="ho-tc-num">{parts.num}</span>
                    <span className="ho-tc-mon">{parts.mon}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => (
              <tr key={room.roomToken}>
                <td className="ho-sheet-room">
                  <div className="flex items-center gap-2.5">
                    <span className="ho-tc-room-num">{roomCode(room.roomLabel)}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-[#13162b]">{room.roomLabel}</p>
                        <span className={hkDotClass(room.housekeeping)} title={`Housekeeping: ${room.housekeeping || "ready"}`} />
                      </div>
                      <p className="truncate text-[11px] font-medium text-[#64748b]">
                        {room.roomType}{room.maxGuests ? ` · ${room.maxGuests} guests` : ""}
                      </p>
                    </div>
                  </div>
                </td>
                {days.map((day) => {
                  const cell = cellKind(room, bookings, day);
                  const weekend = isWeekendDay(day);
                  const isTodayCol = day === today;
                  const selected = selectedDay === day && selectedToken === room.roomToken;
                  const hover = cellHoverText(cell);
                  const tipTitle = `${room.roomLabel} · ${formatSheetDay(day)}`;
                  const stateCls =
                    cell.kind === "available"
                      ? "is-free"
                      : cell.kind === "booked"
                        ? "is-booked"
                        : cell.kind === "occupied"
                          ? "is-occupied"
                          : cell.kind === "checkout"
                            ? "is-checkout"
                            : "is-blocked";

                  return (
                    <td key={`${room.roomToken}-${day}`}>
                      <button
                        type="button"
                        onClick={() => onSelect(room, day)}
                        onMouseEnter={(e) => showTip(e.currentTarget, tipTitle, hover)}
                        onMouseLeave={() => setTip(null)}
                        onFocus={(e) => showTip(e.currentTarget, tipTitle, hover)}
                        onBlur={() => setTip(null)}
                        className={`ho-sheet-cell ${stateCls} ${weekend ? "is-weekend" : ""} ${isTodayCol ? "is-today-col" : ""} ${selected ? "is-selected" : ""}`}
                        aria-label={`${tipTitle}: ${hover}`}
                      >
                        {cell.kind === "available" ? (
                          <span className="ho-tc-free-pill">
                            <span className="ho-tc-free-rest">Free</span>
                            <span className="ho-tc-free-hover">+ Book</span>
                          </span>
                        ) : cell.kind === "booked" && cell.booking ? (
                          <span className="ho-tc-chip is-booked">
                            {!cell.booking.confirmedAt ? <span className="ho-sheet-unconf-dot" aria-hidden /> : null}
                            <span>Booked</span>
                            <small>{firstName(cell.booking.guestName)}</small>
                          </span>
                        ) : cell.kind === "occupied" ? (
                          <span className="ho-tc-chip is-occupied">
                            <span>In stay</span>
                            <small>Active</small>
                          </span>
                        ) : cell.kind === "checkout" ? (
                          <span className="ho-tc-chip is-checkout">
                            <span>Out</span>
                            <small>Free today</small>
                          </span>
                        ) : (
                          <span className="ho-tc-chip is-blocked">
                            <span>OOO</span>
                            <small>Blocked</small>
                          </span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          {rooms.length > 0 ? (
            <tfoot>
              <tr className="ho-sheet-occ-row">
                <td className="ho-sheet-room">Occupancy</td>
                {dayOccupancy.map((item) => {
                  const pillCls =
                    item.total > 0 && item.used >= item.total
                      ? "ho-tc-occ-pill is-full"
                      : item.used > 0
                        ? "ho-tc-occ-pill is-busy"
                        : "ho-tc-occ-pill";
                  return (
                    <td key={`occ-${item.day}`}>
                      <span className={pillCls}>{item.used}/{item.total}</span>
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          ) : null}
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
