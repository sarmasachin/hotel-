"use client";

import type { SheetBooking, SheetRoom } from "@/components/hotel/HotelOwnerSheetGrid";
import { HotelOwnerBookingCard } from "@/components/hotel/HotelOwnerBookingCard";
import {
  filterAndSortBookings,
  type SheetSort,
  type SheetSourceFilter,
} from "@/components/hotel/hotel-sheet-utils";
import { HoEmpty } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";

export function HotelOwnerBookingLists({
  slug,
  hotelName,
  bookings,
  cancelled,
  rooms,
  today,
  query,
  roomType = "all",
  source = "all",
  sort = "checkin_asc",
  busy,
  mode = "upcoming",
  onDetails,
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
  roomType?: string;
  source?: SheetSourceFilter;
  sort?: SheetSort;
  busy?: boolean;
  mode?: "all" | "upcoming" | "pending" | "cancelled";
  onDetails: (booking: SheetBooking) => void;
  onEdit: (booking: SheetBooking) => void;
  onConfirm: (booking: SheetBooking) => void;
  onCancel: (booking: SheetBooking) => void;
  onCheckIn: (booking: SheetBooking, room: SheetRoom) => void;
}) {
  const isCancelled = mode === "cancelled";
  const baseList = isCancelled
    ? cancelled
    : mode === "pending"
      ? bookings.filter((b) => b.checkOut > today && !b.confirmedAt)
      : bookings.filter((b) => b.checkOut > today);

  const items = filterAndSortBookings(baseList, rooms, {
    query,
    roomType,
    source,
    sort,
  });

  const pager = usePagination(items, 8, `${slug}:${mode}:${query}:${roomType}:${source}:${sort}`);
  const title = isCancelled
    ? "Cancelled bookings"
    : mode === "pending"
      ? "Pending confirmation mail"
      : "Upcoming bookings";
  const subtitle = isCancelled
    ? "History of cancelled reservations and their reasons."
    : mode === "pending"
      ? "Send confirmation emails with PDF vouchers so guests receive booking details."
      : "Active and upcoming reservations sorted by your preference.";

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2 px-1">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-[#13162b]">{title}</h3>
          <p className="text-xs text-[#64748b]">{subtitle}</p>
        </div>
        <span className="rounded-full border border-[#e2e8f0] bg-white px-3 py-1 text-xs font-semibold text-[#475569]">
          {items.length} booking{items.length === 1 ? "" : "s"}
        </span>
      </div>

      {items.length === 0 ? (
        <HoEmpty
          title={
            query.trim() || roomType !== "all" || source !== "all"
              ? "No bookings match these filters"
              : isCancelled
                ? "No cancelled bookings"
                : mode === "pending"
                  ? "All bookings are confirmed!"
                  : "No upcoming bookings yet"
          }
          detail={
            isCancelled
              ? "Cancelled reservations appear here with their reason."
              : mode === "pending"
                ? "Every upcoming guest has already received confirmation mail."
                : "Click “+ Book room” or any free cell in the tape chart to add a reservation."
          }
        />
      ) : (
        <div className="space-y-3">
          {pager.paged.map((booking) => {
            const room = rooms.find((r) => r.roomToken === booking.roomToken);
            return (
              <HotelOwnerBookingCard
                key={booking.id}
                slug={slug}
                hotelName={hotelName}
                booking={booking}
                room={room}
                today={today}
                busy={busy}
                cancelled={isCancelled}
                onDetails={onDetails}
                onEdit={onEdit}
                onConfirm={onConfirm}
                onCancel={onCancel}
                onCheckIn={onCheckIn}
              />
            );
          })}
        </div>
      )}

      {items.length > 0 ? (
        <HoPagination
          page={pager.page}
          pageSize={pager.pageSize}
          total={pager.total}
          totalPages={pager.totalPages}
          pageSizeOptions={[8, 16, 32]}
          onPage={pager.setPage}
          onPageSize={pager.setPageSize}
          itemLabel="bookings"
        />
      ) : null}
    </section>
  );
}
