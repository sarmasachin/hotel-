import { getHotelSettings } from "@/lib/hotel-store";
import { sendHotelBookingEmail } from "@/lib/hotel-mail";
import { buildHotelBookingVoucherPdf } from "@/lib/hotel-booking-pdf";
import { formatHotelMealPlan } from "@/lib/hotel-booking-options";
import { formatSheetDate } from "@/lib/hotel-booking-dates";
import type { HotelBooking } from "@/lib/hotel-bookings";

export function hotelBookingConfirmationText(booking: HotelBooking, hotelName: string, checkInTime: string, checkOutTime: string) {
  return `${hotelName} booking confirmed (${booking.id}) for ${booking.guestName}. ${booking.roomLabel}, ${formatSheetDate(booking.checkIn)} to ${formatSheetDate(booking.checkOut)}. Check-in ${checkInTime}, check-out ${checkOutTime}.`;
}

export async function hotelBookingConfirmation(slug: string, booking: HotelBooking) {
  const settings = getHotelSettings(slug);
  const hotelName = settings?.name || "Hotel";
  const checkInTime = settings?.checkInTime || "14:00";
  const checkOutTime = settings?.checkOutTime || "11:00";
  const message = hotelBookingConfirmationText(booking, hotelName, checkInTime, checkOutTime);
  if (!booking.guestEmail) {
    return {
      mailed: false,
      emailedTo: "",
      message,
      notice: `Booking confirmed! No email on file — share voucher via PDF or WhatsApp.`,
    };
  }
  const voucher = buildHotelBookingVoucherPdf(slug, booking);
  try {
    const mail = await sendHotelBookingEmail(
      booking.guestEmail,
      hotelName,
      message,
      {
        bookingId: booking.id,
        guestName: booking.guestName,
        roomLabel: booking.roomLabel,
        checkIn: formatSheetDate(booking.checkIn),
        checkOut: formatSheetDate(booking.checkOut),
        checkInTime,
        checkOutTime,
        nights: voucher.estimate.nights,
        persons: booking.persons,
        mealPlan: formatHotelMealPlan(booking.mealPlan),
        estimatedTotal: voucher.estimate.estimatedTotal,
        advance: voucher.estimate.advance,
        balanceDue: voucher.estimate.balanceDue,
        extraService: booking.extraService,
        hotelAddress: settings?.address || "",
        hotelPhone: settings?.phone || "",
        reception: settings?.reception || "",
      },
      { filename: voucher.filename, content: voucher.content },
    );
    if (mail.sent) {
      return {
        mailed: true,
        emailedTo: booking.guestEmail,
        message,
        notice: `Booking confirmed & PDF voucher emailed to ${booking.guestEmail}.`,
      };
    }
  } catch {
    return {
      mailed: false,
      emailedTo: booking.guestEmail,
      message,
      notice: `Booking confirmed, but email could not be sent right now. Download PDF voucher or send on WhatsApp.`,
    };
  }
  return {
    mailed: false,
    emailedTo: booking.guestEmail,
    message,
    notice: `Booking confirmed. Email SMTP is not configured on this server — share PDF voucher or WhatsApp.`,
  };
}
