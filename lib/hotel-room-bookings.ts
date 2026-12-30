import { hotelBookingRows, saveHotelBookingRows, type HotelBooking } from "@/lib/hotel-bookings";

function isOpenBooking(entry: HotelBooking) {
  return entry.status === "booked" || entry.status === "checked_in";
}

export function hotelRoomHasOpenBooking(slug: string, roomToken: string) {
  const key = slug.trim().toLowerCase();
  const token = roomToken.trim();
  return hotelBookingRows().some(
    (entry) => entry.slug === key && entry.roomToken === token && isOpenBooking(entry),
  );
}

export function syncHotelBookingsForRoom(slug: string, roomToken: string, room: string, roomLabel: string) {
  const key = slug.trim().toLowerCase();
  const token = roomToken.trim();
  const rows = hotelBookingRows();
  let changed = false;
  const next = rows.map((entry) => {
    if (entry.slug !== key || entry.roomToken !== token || !isOpenBooking(entry)) return entry;
    if (entry.room === room && entry.roomLabel === roomLabel) return entry;
    changed = true;
    return { ...entry, room, roomLabel };
  });
  if (changed) saveHotelBookingRows(next);
}
