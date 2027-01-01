"use client";

import { formatSheetDate } from "@/lib/hotel-booking-dates";
import { formatHotelBookingSource, formatHotelMealPlan } from "@/lib/hotel-booking-options";
import { bookingWhatsAppUrl } from "@/lib/hotel-whatsapp";
import type { SheetBooking } from "@/components/hotel/HotelOwnerSheetGrid";

export function HotelOwnerBookingConfirmCard({
  slug,
  hotelName,
  booking,
  busy,
  onConfirm,
  onDismiss,
}: {
  slug: string;
  hotelName?: string;
  booking: SheetBooking;
  busy: boolean;
  onConfirm: (booking: SheetBooking) => void;
  onDismiss: () => void;
}) {
  const isConfirmed = Boolean(booking.confirmedAt);
  const voucherUrl = `/api/hotel-owner/bookings?slug=${encodeURIComponent(slug)}&format=voucher&id=${encodeURIComponent(booking.id)}`;

  return (
    <section className="overflow-hidden rounded-2xl border border-[#dbe2ee] bg-white shadow-[0_14px_34px_rgba(19,22,43,0.1)]">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#13162b] via-[#1c2142] to-[#342370] px-5 py-4 text-white">
        <div>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
              isConfirmed ? "bg-emerald-500/20 text-emerald-200" : "bg-amber-400/20 text-amber-200"
            }`}
          >
            {isConfirmed ? "Confirmed" : "Ready to confirm"}
          </span>
          <h3 className="mt-1.5 text-lg font-bold tracking-tight">
            {booking.roomLabel} · {booking.guestName}
          </h3>
          <p className="mt-0.5 text-xs text-slate-300">
            {formatHotelBookingSource(booking.bookingSource, booking.agentName)} · {formatSheetDate(booking.checkIn)} to {formatSheetDate(booking.checkOut)} · {booking.persons || 1} person(s) · {formatHotelMealPlan(booking.mealPlan)}
            {booking.manualRate ? ` · ₹${booking.manualRate}/night` : ""}
            {booking.advance ? ` · Advance ₹${booking.advance}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
        >
          Close
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <p className="max-w-lg text-sm text-[#475569]">
          {booking.guestEmail ? (
            <>
              Click <span className="font-semibold text-[#13162b]">Confirm &amp; send mail</span> to email the booking confirmation &amp;{" "}
              <span className="font-semibold text-[#13162b]">PDF voucher</span> to{" "}
              <span className="font-semibold text-[#4f46e5]">{booking.guestEmail}</span>.
            </>
          ) : (
            <>No email saved on this booking — you can confirm, download the PDF voucher, or share on WhatsApp.</>
          )}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(booking)}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(109,94,252,0.28)] transition hover:opacity-95 disabled:opacity-60"
          >
            {busy ? "Sending…" : isConfirmed ? "Resend confirmation mail" : "Confirm & send mail"}
          </button>
          <a
            href={voucherUrl}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-[#dbe2ee] bg-[#f8fafc] px-3.5 text-xs font-semibold text-[#13162b] hover:bg-[#eef2f7]"
          >
            PDF Voucher
          </a>
          <a
            href={bookingWhatsAppUrl({
              hotelName,
              roomLabel: booking.roomLabel,
              guestName: booking.guestName,
              guestPhone: booking.guestPhone,
              checkIn: formatSheetDate(booking.checkIn),
              checkOut: formatSheetDate(booking.checkOut),
              persons: booking.persons || 1,
              mealPlan: formatHotelMealPlan(booking.mealPlan),
              bookingSource: booking.bookingSource,
              agentName: booking.agentName,
              manualRate: booking.manualRate,
              advance: booking.advance || 0,
            })}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
