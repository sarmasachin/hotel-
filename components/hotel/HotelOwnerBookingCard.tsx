"use client";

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
import { IconEye, IconFilePdf } from "@/components/hotel/HotelOwnerBillsIcons";
import { IconMail, IconWhatsApp } from "@/components/hotel/HotelOwnerGuestIcons";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

export function HotelOwnerBookingCard({
  slug,
  hotelName,
  booking,
  room,
  today,
  busy,
  cancelled,
  onDetails,
  onEdit,
  onConfirm,
  onCancel,
  onCheckIn,
}: {
  slug: string;
  hotelName?: string;
  booking: SheetBooking;
  room?: SheetRoom;
  today: string;
  busy?: boolean;
  cancelled?: boolean;
  onDetails: (booking: SheetBooking) => void;
  onEdit: (booking: SheetBooking) => void;
  onConfirm: (booking: SheetBooking) => void;
  onCancel: (booking: SheetBooking) => void;
  onCheckIn: (booking: SheetBooking, room: SheetRoom) => void;
}) {
  const nights = bookingNights(booking);
  const est = bookingEstimate(booking);
  const adv = Number(booking.advance) || 0;
  const paidPct = bookingPaidPercent(booking);
  const isConfirmed = Boolean(booking.confirmedAt);
  const due = !cancelled && booking.checkIn <= today && booking.checkOut > today && room?.stayPhase !== "active";
  const hk = hkMeta(room?.housekeeping);
  const ready = (room?.housekeeping || "ready") === "ready";
  const cardCls = cancelled
    ? "is-cancelled"
    : !isConfirmed
      ? "is-unconfirmed"
      : "";

  return (
    <article className={`ho-book-card ${cardCls} p-4 pl-5`}>
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <div className="ho-book-avatar" aria-hidden>{bookingInitials(booking.guestName)}</div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[#13162b]">
                {booking.roomLabel} · {booking.guestName}
              </p>
              <HoPill tone={booking.bookingSource === "travel_agent" ? "info" : "neutral"}>
                {formatHotelBookingSource(booking.bookingSource, booking.agentName)}
              </HoPill>
              {cancelled ? (
                <HoPill tone="bad">Cancelled</HoPill>
              ) : isConfirmed ? (
                <HoPill tone="ok">Confirmed</HoPill>
              ) : (
                <HoPill tone="warn">Pending mail</HoPill>
              )}
              {due ? (
                <HoPill tone={ready ? "ok" : "warn"}>
                  {ready ? "Check-in due" : `HK: ${hk.label}`}
                </HoPill>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748b]">
              <span className="font-semibold text-[#334155]">
                {formatSheetDate(booking.checkIn)} → {formatSheetDate(booking.checkOut)}
              </span>
              <span>{nights} night{nights === 1 ? "" : "s"}</span>
              <span>{booking.persons || 1} guest{(booking.persons || 1) === 1 ? "" : "s"}</span>
              {booking.guestPhone ? <span className="tabular-nums">{booking.guestPhone}</span> : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-[#f4f6fb] px-2.5 py-1 text-[11px] font-semibold text-[#334155]">
                {formatHotelMealPlan(booking.mealPlan)}
              </span>
              {booking.manualRate ? (
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800">
                  {formatSheetInr(booking.manualRate)}/night
                </span>
              ) : null}
              {booking.idNote ? (
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                  ID: {booking.idNote}
                </span>
              ) : null}
              {booking.extraService ? (
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                  {booking.extraService}
                </span>
              ) : null}
              {cancelled && booking.cancelReason ? (
                <span className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700">
                  Reason: {booking.cancelReason}
                </span>
              ) : null}
            </div>

            {!cancelled && (est > 0 || adv > 0) ? (
              <div className="max-w-sm space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-[#64748b]">
                    Advance {formatSheetInr(adv)}{est > 0 ? ` of ${formatSheetInr(est)}` : ""}
                  </span>
                  {est > 0 ? <span className="tabular-nums text-[#334155]">{paidPct}%</span> : null}
                </div>
                {est > 0 ? <progress className="ho-book-progress" value={paidPct} max={100} /> : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2.5 lg:items-end">
          {est > 0 ? (
            <div className="lg:text-right">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">
                Est. stay value
              </p>
              <p className="text-xl font-bold tracking-tight tabular-nums text-[#13162b]">
                {formatSheetInr(est)}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
            <button
              type="button"
              onClick={() => onDetails(booking)}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#1e293b] hover:border-[#c7d2fe] hover:bg-[#f8f7ff]"
            >
              <IconEye className="h-3.5 w-3.5" />
              Details
            </button>
            {!cancelled && due && room ? (
              <button
                type="button"
                disabled={busy || !ready}
                onClick={() => onCheckIn(booking, room)}
                className="inline-flex h-8 items-center rounded-full bg-gradient-to-r from-[#10b981] to-[#059669] px-3.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
              >
                Check in
              </button>
            ) : null}
            {!cancelled && !isConfirmed ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onConfirm(booking)}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-3 text-xs font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
              >
                <IconMail className="h-3.5 w-3.5" />
                Confirm &amp; Mail
              </button>
            ) : null}
            {!cancelled ? (
              <a
                href={voucherPdfHref(slug, booking.id)}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#475569] hover:bg-[#f8fafc]"
              >
                <IconFilePdf className="h-3.5 w-3.5" />
                Voucher
              </a>
            ) : null}
            {!cancelled && booking.guestPhone ? (
              <a
                href={bookingWaUrl(hotelName, booking)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 text-xs font-semibold text-[#166534] hover:bg-[#dcfce7]"
              >
                <IconWhatsApp className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            ) : null}
            {!cancelled ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onEdit(booking)}
                  className="inline-flex h-8 items-center rounded-full border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onCancel(booking)}
                  className="inline-flex h-8 items-center rounded-full border border-red-200 bg-red-50 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Cancel
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
