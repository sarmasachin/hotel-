"use client";

import { formatSheetDate } from "@/lib/hotel-booking-dates";
import { formatHotelBookingSource, formatHotelMealPlan } from "@/lib/hotel-booking-options";
import { bookingWhatsAppUrl } from "@/lib/hotel-whatsapp";
import type { SheetBooking, SheetRoom } from "@/components/hotel/HotelOwnerSheetGrid";
import { HoPill } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";

function matchesQuery(booking: SheetBooking, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [
    booking.guestName,
    booking.guestPhone,
    booking.roomLabel,
    booking.idNote || "",
    booking.agentName || "",
    booking.bookingSource === "travel_agent" ? "travel agent" : "direct",
  ]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

export function HotelOwnerBookingLists({
  slug,
  hotelName,
  bookings,
  cancelled,
  rooms,
  today,
  query,
  busy,
  mode = "all",
  onQuery,
  onEdit,
  onConfirm,
  onCancel,
  onCheckIn,
}: {
  slug: string;
  hotelName?: string;
  bookings: SheetBooking[];
  cancelled: SheetBooking[];
  rooms: SheetRoom[];
  today: string;
  query: string;
  busy?: boolean;
  mode?: "all" | "upcoming" | "cancelled";
  onQuery: (value: string) => void;
  onEdit: (booking: SheetBooking) => void;
  onConfirm: (booking: SheetBooking) => void;
  onCancel: (booking: SheetBooking) => void;
  onCheckIn: (booking: SheetBooking, room: SheetRoom) => void;
}) {
  const upcoming = bookings
    .filter((booking) => booking.checkOut > today && matchesQuery(booking, query))
    .slice()
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.roomLabel.localeCompare(b.roomLabel));
  const cancelledRows = cancelled.filter((booking) => matchesQuery(booking, query));
  const upcomingPager = usePagination(upcoming, 8, `${slug}:${mode}:${query}:up`);
  const cancelledPager = usePagination(cancelledRows, 8, `${slug}:${mode}:${query}:cx`);

  return (
    <div className="space-y-4">
      {mode !== "cancelled" ? (
      <section className="ho-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">Upcoming bookings</h3>
            <p className="mt-1 text-sm text-[#8b93a7]">Search by guest name, mobile, room, or ID note.</p>
          </div>
          <label className="block w-full text-xs font-medium text-[#5d6578] sm:w-auto sm:min-w-[240px] sm:max-w-xs">
            Search bookings
            <input
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              placeholder="Name, mobile, or room"
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
            />
          </label>
        </div>
        {upcoming.length === 0 ? (
          <p className="mt-4 text-sm text-[#8b93a7]">{query.trim() ? "No upcoming booking matches this search." : "No upcoming booking right now."}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {upcomingPager.paged.map((booking) => {
              const room = rooms.find((entry) => entry.roomToken === booking.roomToken);
              const due = booking.checkIn <= today && booking.checkOut > today && room?.stayPhase !== "active";
              const ready = (room?.housekeeping || "ready") === "ready";
              return (
                <li key={booking.id} className="rounded-2xl border border-[#eceef5] px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">
                          {booking.roomLabel} · {booking.guestName}
                        </p>
                        <HoPill tone={booking.bookingSource === "travel_agent" ? "info" : "neutral"}>
                          {formatHotelBookingSource(booking.bookingSource, booking.agentName)}
                        </HoPill>
                      </div>
                      <p className="mt-1 text-sm text-[#8b93a7]">
                        {formatSheetDate(booking.checkIn)} to {formatSheetDate(booking.checkOut)} · {booking.persons || 1} person(s) · {formatHotelMealPlan(booking.mealPlan)}
                        {booking.manualRate ? ` · ₹${booking.manualRate}/night` : ""}
                        {booking.guestPhone ? ` · ${booking.guestPhone}` : ""}
                      </p>
                      <p className="mt-1 text-xs text-[#8b93a7]">
                        {booking.idNote ? `ID note: ${booking.idNote}` : "No ID note"}
                        {booking.advance ? ` · Advance ₹${booking.advance}` : " · No advance"}
                        {booking.extraService ? ` · ${booking.extraService}` : ""}
                      </p>
                    </div>
                    <HoPill tone={booking.confirmedAt ? "ok" : "warn"}>
                      {booking.confirmedAt ? "Confirmed" : "Pending confirm"}
                    </HoPill>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onConfirm(booking)}
                      className={booking.confirmedAt ? "ho-btn-ghost" : "ho-btn"}
                    >
                      {booking.confirmedAt ? "Resend mail" : "Confirm & send mail"}
                    </button>
                    <a
                      href={`/api/hotel-owner/bookings?slug=${encodeURIComponent(slug)}&format=voucher&id=${encodeURIComponent(booking.id)}`}
                      className="inline-flex min-h-10 items-center rounded-full border border-[#dbe2ee] bg-white px-4 text-sm font-semibold text-[#13162b]"
                    >
                      PDF Voucher
                    </a>
                    <button type="button" onClick={() => onEdit(booking)} className="ho-btn-ghost">
                      Edit
                    </button>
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
                      className="inline-flex min-h-10 items-center rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-4 text-sm font-semibold text-[#166534]"
                    >
                      WhatsApp
                    </a>
                    <button type="button" onClick={() => onCancel(booking)} className="ho-btn-danger">
                      Cancel booking
                    </button>
                    {due && room ? (
                      ready ? (
                        <button type="button" onClick={() => onCheckIn(booking, room)} className="ho-btn">
                          Check in this booking
                        </button>
                      ) : (
                        <span className="self-center text-xs font-semibold text-[#c48412]">Ready housekeeping before check-in</span>
                      )
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {upcoming.length > 0 ? (
          <HoPagination
            page={upcomingPager.page}
            pageSize={upcomingPager.pageSize}
            total={upcomingPager.total}
            totalPages={upcomingPager.totalPages}
            pageSizeOptions={[8, 16, 24]}
            onPage={upcomingPager.setPage}
            onPageSize={upcomingPager.setPageSize}
            itemLabel="bookings"
          />
        ) : null}
      </section>
      ) : null}

      {mode !== "upcoming" ? (
      <section className="ho-card p-5">
        <h3 className="text-lg font-semibold tracking-tight">Cancelled bookings</h3>
        <p className="mt-1 text-sm text-[#8b93a7]">Recent cancellations and the reason saved with each one.</p>
        {cancelledRows.length === 0 ? (
          <p className="mt-4 text-sm text-[#8b93a7]">{query.trim() ? "No cancelled booking matches this search." : "No cancelled booking yet."}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {cancelledPager.paged.map((booking) => (
              <li key={booking.id} className="rounded-2xl border border-[#eceef5] px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">
                    {booking.roomLabel} · {booking.guestName}
                  </p>
                  <HoPill tone={booking.bookingSource === "travel_agent" ? "info" : "neutral"}>
                    {formatHotelBookingSource(booking.bookingSource, booking.agentName)}
                  </HoPill>
                </div>
                <p className="mt-1 text-sm text-[#8b93a7]">
                  {formatSheetDate(booking.checkIn)} to {formatSheetDate(booking.checkOut)}
                  {booking.manualRate ? ` · ₹${booking.manualRate}/night` : ""}
                </p>
                <p className="mt-1 text-sm text-[#5d6578]">Reason: {booking.cancelReason || "No reason saved"}</p>
              </li>
            ))}
          </ul>
        )}
        {cancelledRows.length > 0 ? (
          <HoPagination
            page={cancelledPager.page}
            pageSize={cancelledPager.pageSize}
            total={cancelledPager.total}
            totalPages={cancelledPager.totalPages}
            pageSizeOptions={[8, 16, 24]}
            onPage={cancelledPager.setPage}
            onPageSize={cancelledPager.setPageSize}
            itemLabel="cancelled"
          />
        ) : null}
      </section>
      ) : null}
    </div>
  );
}
