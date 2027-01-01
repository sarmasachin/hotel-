"use client";

import { useEffect, useState } from "react";
import { formatSheetDate } from "@/lib/hotel-booking-dates";
import { formatHotelBookingSource, formatHotelMealPlan } from "@/lib/hotel-booking-options";
import type { SheetBooking, SheetRoom } from "@/components/hotel/HotelOwnerSheetGrid";
import {
  bookingEstimate,
  bookingInitials,
  bookingNights,
  bookingPaidPercent,
  bookingWaUrl,
  formatSheetInr,
  hkMeta,
  voucherPdfHref,
} from "@/components/hotel/hotel-sheet-utils";
import { IconFilePdf } from "@/components/hotel/HotelOwnerBillsIcons";
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconMail,
  IconPhone,
  IconWhatsApp,
} from "@/components/hotel/HotelOwnerGuestIcons";

export function HotelOwnerBookingDrawer({
  slug,
  hotelName,
  booking,
  room,
  today,
  busy,
  onClose,
  onEdit,
  onConfirm,
  onCancel,
  onCheckIn,
  onCopy,
}: {
  slug: string;
  hotelName?: string;
  booking: SheetBooking;
  room?: SheetRoom;
  today: string;
  busy?: boolean;
  onClose: () => void;
  onEdit: (booking: SheetBooking) => void;
  onConfirm: (booking: SheetBooking) => void;
  onCancel: (booking: SheetBooking) => void;
  onCheckIn: (booking: SheetBooking, room: SheetRoom) => void;
  onCopy: (value: string, label: string) => void;
}) {
  const [copiedId, setCopiedId] = useState("");
  const nights = bookingNights(booking);
  const est = bookingEstimate(booking);
  const adv = Number(booking.advance) || 0;
  const dueBalance = Math.max(0, est - adv);
  const paidPct = bookingPaidPercent(booking);
  const isConfirmed = Boolean(booking.confirmedAt);
  const canCheckIn = booking.checkIn <= today && booking.checkOut > today && room?.stayPhase !== "active";
  const hk = hkMeta(room?.housekeeping);
  const ready = (room?.housekeeping || "ready") === "ready";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copyLocal = (val: string, label: string, id: string) => {
    onCopy(val, label);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? "" : prev)), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Booking ${booking.guestName}`}>
      <div className="absolute inset-0 bg-[#0f172a]/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden />

      <aside className="ho-book-drawer-panel relative z-10 flex h-full w-full max-w-lg flex-col bg-[#f8fafc] shadow-[-24px_0_64px_rgba(15,23,42,0.28)]">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0e1226] via-[#1c2142] to-[#31226b] px-6 pb-6 pt-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-base font-extrabold">
                {bookingInitials(booking.guestName)}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-200/90">
                  {booking.roomLabel}{room?.roomType ? ` · ${room.roomType}` : ""}
                </p>
                <h3 className="truncate text-lg font-bold tracking-tight">{booking.guestName}</h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close booking details"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white hover:bg-white/20"
            >
              <IconClose className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300/80">
                Estimated stay total
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-white">
                {est > 0 ? formatSheetInr(est) : "Rate not set"}
              </p>
              <p className="mt-0.5 text-xs text-slate-300">
                {formatSheetDate(booking.checkIn)} → {formatSheetDate(booking.checkOut)} · {nights} night{nights === 1 ? "" : "s"}
              </p>
            </div>
            <span className={`ho-book-seal ${isConfirmed ? "" : "is-pending"}`}>
              {isConfirmed ? "Confirmed" : "Pending mail"}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          <div className="rounded-2xl border border-[#e7ebf4] bg-white p-4 shadow-sm space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">Guest contact</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 text-xs text-[#475569]">
                <p className="text-sm font-bold text-[#13162b]">{booking.guestName}</p>
                {booking.guestPhone ? <p className="tabular-nums">{booking.guestPhone}</p> : null}
                {booking.guestEmail ? <p>{booking.guestEmail}</p> : null}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {booking.guestPhone ? (
                  <>
                    <a
                      href={`tel:${booking.guestPhone}`}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
                    >
                      <IconPhone className="h-3.5 w-3.5" />
                      Call
                    </a>
                    <button
                      type="button"
                      onClick={() => copyLocal(booking.guestPhone, "Mobile copied", "phone")}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
                    >
                      {copiedId === "phone" ? <IconCheck className="h-3.5 w-3.5 text-emerald-600" /> : <IconCopy className="h-3.5 w-3.5" />}
                      {copiedId === "phone" ? "Copied" : "Copy"}
                    </button>
                  </>
                ) : null}
                {booking.guestEmail ? (
                  <button
                    type="button"
                    onClick={() => copyLocal(booking.guestEmail!, "Email copied", "email")}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
                  >
                    {copiedId === "email" ? <IconCheck className="h-3.5 w-3.5 text-emerald-600" /> : <IconMail className="h-3.5 w-3.5" />}
                    {copiedId === "email" ? "Copied" : "Email"}
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e7ebf4] bg-white p-4 shadow-sm space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">Reservation details</p>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <DetailCell label="Booking source" value={formatHotelBookingSource(booking.bookingSource, booking.agentName)} />
              <DetailCell label="Meal plan" value={formatHotelMealPlan(booking.mealPlan)} />
              <DetailCell label="Guests" value={`${booking.persons || 1} person(s)`} />
              <DetailCell label="Housekeeping" value={hk.label} />
              <DetailCell label="Rate / night" value={booking.manualRate ? formatSheetInr(booking.manualRate) : "—"} />
              <DetailCell label="Booking ID" value={booking.id.slice(0, 12)} mono />
              {booking.idNote ? <DetailCell label="ID note" value={booking.idNote} /> : null}
              {booking.extraService ? <DetailCell label="Extra service" value={booking.extraService} /> : null}
            </dl>
          </div>

          <div className="rounded-2xl border border-[#e7ebf4] bg-white p-4 shadow-sm space-y-2.5 text-xs">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">Payment estimate</p>
            <div className="flex justify-between text-[#475569]">
              <span>Room ({nights} × {booking.manualRate ? formatSheetInr(booking.manualRate) : "—"})</span>
              <span className="font-semibold tabular-nums">{est > 0 ? formatSheetInr(est) : "—"}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Advance received</span>
              <span className="font-semibold tabular-nums">{formatSheetInr(adv)}</span>
            </div>
            {est > 0 ? (
              <>
                <div className="flex justify-between border-t border-[#eef1f7] pt-2 text-sm font-bold text-[#13162b]">
                  <span>Balance at check-in</span>
                  <span className="tabular-nums">{formatSheetInr(dueBalance)}</span>
                </div>
                <progress className="ho-book-progress" value={paidPct} max={100} />
              </>
            ) : null}
          </div>
        </div>

        <div className="border-t border-[#e2e8f0] bg-white px-5 py-4 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            {canCheckIn && room ? (
              <button
                type="button"
                disabled={busy || !ready}
                onClick={() => onCheckIn(booking, room)}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] px-4 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
              >
                {ready ? "Check in now" : `Room ${hk.label}`}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => onConfirm(booking)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
              >
                <IconMail className="h-4 w-4" />
                {isConfirmed ? "Resend mail" : "Confirm & Mail"}
              </button>
            )}
            <a
              href={bookingWaUrl(hotelName, booking)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#86efac] bg-[#f0fdf4] px-4 text-xs font-bold text-[#166534] hover:bg-[#dcfce7]"
            >
              <IconWhatsApp className="h-4 w-4" />
              WhatsApp
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={voucherPdfHref(slug, booking.id)}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              <IconFilePdf className="h-3.5 w-3.5" />
              PDF Voucher
            </a>
            <button
              type="button"
              disabled={busy}
              onClick={() => onEdit(booking)}
              className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              Edit
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onCancel(booking)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              Cancel
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function DetailCell({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">{label}</dt>
      <dd className={`mt-0.5 font-semibold text-[#1e293b] ${mono ? "font-mono text-[11px]" : ""}`}>{value}</dd>
    </div>
  );
}
