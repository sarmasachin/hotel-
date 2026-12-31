import { getHotelSettings } from "@/lib/hotel-store";
import { sendHotelBookingEmail } from "@/lib/hotel-mail";
import type { HotelBooking } from "@/lib/hotel-bookings";

export function hotelBookingConfirmationText(booking: HotelBooking, hotelName: string, checkInTime: string, checkOutTime: string) {
  return `${hotelName} booking confirmed for ${booking.guestName}. ${booking.roomLabel}, ${booking.checkIn} to ${booking.checkOut}. Check-in ${checkInTime}, check-out ${checkOutTime}.`;
}

export async function hotelBookingConfirmation(slug: string, booking: HotelBooking) {
  const settings = getHotelSettings(slug);
  const hotelName = settings?.name || "Hotel";
  const message = hotelBookingConfirmationText(
    booking,
    hotelName,
    settings?.checkInTime || "14:00",
    settings?.checkOutTime || "11:00",
  );
  if (!booking.guestEmail) {
    return { message, notice: `Share this confirmation: ${message}` };
  }
  try {
    const mail = await sendHotelBookingEmail(booking.guestEmail, hotelName, message, {
      guestName: booking.guestName,
      roomLabel: booking.roomLabel,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      checkInTime: settings?.checkInTime || "14:00",
      checkOutTime: settings?.checkOutTime || "11:00",
      persons: booking.persons,
      mealPlan: booking.mealPlan,
      advance: booking.advance,
      extraService: booking.extraService,
      reception: settings?.reception || "",
    });
    if (mail.sent) return { message, notice: `Confirmation emailed. ${message}` };
  } catch {
    return { message, notice: `Email not sent. Share this confirmation: ${message}` };
  }
  return { message, notice: `Email not sent. Share this confirmation: ${message}` };
}
