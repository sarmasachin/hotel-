import { setRoomFolioAdvance, setRoomNightlyRate } from "@/lib/hotel-folio-ops";
import { checkInRoom } from "@/lib/hotel-stays";
import { getDemoHotel } from "@/lib/hotel-store";
import { findHotelBooking, markHotelBookingCheckedIn } from "@/lib/hotel-bookings";
import { istDateKey, nightsBetween } from "@/lib/hotel-booking-dates";
import { canCheckInWithHousekeeping } from "@/lib/hotel-housekeeping";
import { roomIsOutOfOrder, roomMaxGuests } from "@/lib/hotel-room-fields";
import { getStayPhase } from "@/lib/hotel-stay";

export function checkInHotelBooking(
  slug: string,
  id: string,
  guest: {
    name?: string;
    phone?: string;
    email?: string;
    age?: number;
    kind?: string;
  },
) {
  const booking = findHotelBooking(slug, id);
  if (!booking) return { ok: false as const, error: "Booking not found." };
  const today = istDateKey();
  if (booking.checkIn > today || booking.checkOut <= today) {
    return { ok: false as const, error: "Check-in is only for a booking that starts today or is already due." };
  }
  const hotel = getDemoHotel(slug, booking.roomToken);
  if (!hotel) return { ok: false as const, error: "Room not found." };
  if (getStayPhase(hotel) === "active") {
    return { ok: false as const, error: `${booking.roomLabel} still has a guest. Check out first.` };
  }
  if (!canCheckInWithHousekeeping(hotel.housekeeping)) {
    return { ok: false as const, error: `${booking.roomLabel} must be Ready before check-in.` };
  }
  if (roomIsOutOfOrder(hotel)) {
    return { ok: false as const, error: `${booking.roomLabel} is out of order.` };
  }
  if (booking.persons > roomMaxGuests(hotel)) {
    return { ok: false as const, error: `${booking.roomLabel} allows up to ${roomMaxGuests(hotel)} guests.` };
  }
  const nights = nightsBetween(today, booking.checkOut);
  if (nights < 1) return { ok: false as const, error: "This booking has no remaining night." };
  if (nights > 14) return { ok: false as const, error: "Check-in supports up to 14 nights." };

  const room = checkInRoom(slug, booking.roomToken, {
    name: String(guest.name || booking.guestName),
    phone: String(guest.phone || booking.guestPhone),
    email: String(guest.email || booking.guestEmail),
    nights,
    age: guest.age,
    kind: guest.kind,
  });
  if (!room) {
    return { ok: false as const, error: "Please enter a valid guest name, 10-digit mobile number, email, and age." };
  }
  if (booking.manualRate > 0) {
    const rated = setRoomNightlyRate(slug, booking.roomToken, booking.manualRate);
    if (!rated.ok) return rated;
  }
  if (booking.advance > 0) {
    const advanced = setRoomFolioAdvance(slug, booking.roomToken, booking.advance);
    if (!advanced.ok) return advanced;
  }
  const marked = markHotelBookingCheckedIn(slug, booking.id);
  if (!marked.ok) return marked;
  return { ok: true as const, booking: marked.booking, room };
}
