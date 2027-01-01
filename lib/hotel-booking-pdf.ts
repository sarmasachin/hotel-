import { formatSheetDate, nightsBetween } from "@/lib/hotel-booking-dates";
import { formatHotelBookingSource, formatHotelMealPlan } from "@/lib/hotel-booking-options";
import type { HotelBooking } from "@/lib/hotel-bookings";
import { getHotelBillingSettings } from "@/lib/hotel-billing-settings";
import { getHotelSettings, listHotelOwnerRooms } from "@/lib/hotel-store";
import { getHotelPricingSettings } from "@/lib/hotel-pricing";
import { calculateNightlyStayPreview } from "@/lib/hotel-pricing-calc";
import { renderInvoicePdf } from "@/lib/pdf-invoice";
import { pdfFilename } from "@/lib/hotel-bill-pdf";

function rs(amount: number) {
  return `Rs. ${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;
}

export type BookingVoucherEstimate = {
  nights: number;
  roomType: string;
  baseTotal: number;
  gstPercent: number;
  gstAmount: number;
  estimatedTotal: number;
  advance: number;
  balanceDue: number;
};

export function computeBookingEstimate(slug: string, booking: HotelBooking): BookingVoucherEstimate {
  const nights = Math.max(1, nightsBetween(booking.checkIn, booking.checkOut));
  const rooms = listHotelOwnerRooms(slug)?.rooms || [];
  const room = rooms.find((r) => r.roomToken === booking.roomToken);
  const roomType = room?.roomType || "Standard";
  const billing = getHotelBillingSettings(slug);
  const pricing = getHotelPricingSettings(slug);
  const hasManualRate = typeof booking.manualRate === "number" && booking.manualRate >= 500;
  const baseRate = hasManualRate ? Math.round(booking.manualRate) : billing?.roomRates[roomType] || 2999;
  const gstPercent = billing?.gstPercent ?? 5;
  const preview = hasManualRate
    ? null
    : calculateNightlyStayPreview({
        baseRate,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        weekendPercent: pricing?.weekendPercent || 0,
        seasonalRates: pricing?.seasonalRates || [],
        gstPercent,
      });
  const baseTotal = preview ? preview.subtotal : Math.round(baseRate * nights);
  const gstAmount = preview ? preview.gst : Math.round((baseTotal * gstPercent) / 100);
  const estimatedTotal = preview ? preview.grandTotal : baseTotal + gstAmount;
  const advance = Math.max(0, Math.round(Number(booking.advance || 0)));
  const balanceDue = Math.max(0, estimatedTotal - advance);
  return { nights, roomType, baseTotal, gstPercent, gstAmount, estimatedTotal, advance, balanceDue };
}

export function buildHotelBookingVoucherPdf(slug: string, booking: HotelBooking): {
  filename: string;
  content: Buffer;
  estimate: BookingVoucherEstimate;
} {
  const settings = getHotelSettings(slug);
  const hotelName = settings?.name || "Hotel";
  const estimate = computeBookingEstimate(slug, booking);
  const checkInTime = settings?.checkInTime || "14:00";
  const checkOutTime = settings?.checkOutTime || "11:00";
  const issuedAt = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const content = renderInvoicePdf({
    brandName: hotelName,
    brandSublines: [
      settings?.address || "",
      [settings?.phone ? `Phone: ${settings.phone}` : "", settings?.reception || ""].filter(Boolean).join(" | "),
    ],
    kicker: "Booking Confirmation Voucher",
    billId: booking.id,
    issuedAt,
    statusLabel: booking.confirmedAt ? "Confirmed" : "Reserved",
    isPaid: Boolean(booking.confirmedAt),
    leftMetaTitle: "Guest Details",
    leftMetaLines: [
      booking.guestName || "Guest",
      booking.guestPhone ? `Mobile: ${booking.guestPhone}` : "",
      booking.guestEmail || "",
      `Guests: ${booking.persons || 1} person(s)`,
    ].filter(Boolean),
    rightMetaTitle: "Reservation Details",
    rightMetaLines: [
      `${booking.roomLabel} | ${estimate.roomType}`,
      `Source: ${formatHotelBookingSource(booking.bookingSource, booking.agentName)}`,
      `Check-in: ${formatSheetDate(booking.checkIn)} (${checkInTime})`,
      `Check-out: ${formatSheetDate(booking.checkOut)} (${checkOutTime})`,
      `Duration: ${estimate.nights} night(s) | ${formatHotelMealPlan(booking.mealPlan)}`,
    ],
    lines: [
      {
        description: `${booking.roomLabel} (${estimate.roomType}) - ${estimate.nights} night(s)`,
        qty: String(estimate.nights),
        rate: rs(Math.round(estimate.baseTotal / estimate.nights)),
        amount: rs(estimate.baseTotal),
      },
      ...(booking.extraService
        ? [{ description: `Special request: ${booking.extraService}`, qty: "-", rate: "-", amount: "Included" }]
        : []),
    ],
    totals: [
      { label: "Room charges (est.)", value: rs(estimate.baseTotal) },
      { label: `GST (${estimate.gstPercent}%)`, value: rs(estimate.gstAmount) },
      { label: "Estimated total", value: rs(estimate.estimatedTotal), tone: "strong" },
      ...(estimate.advance > 0
        ? [{ label: "Advance paid", value: `-${rs(estimate.advance)}`, tone: "discount" as const }]
        : []),
    ],
    grandTotalLabel: estimate.advance > 0 ? "Balance at check-in" : "Payable at check-in",
    grandTotalValue: rs(estimate.balanceDue),
    paymentNoteLines: [
      estimate.advance > 0 ? `Advance received: ${rs(estimate.advance)}` : "No advance recorded yet.",
      "Please carry a valid government photo ID at check-in.",
      "Early check-in / late check-out subject to availability.",
      "For changes or cancellation, contact Reception.",
    ],
    footerLeft: `${hotelName} - Scan the room QR after check-in for Wi-Fi & room service.`,
    footerRight: "Powered by QorMenu",
  });

  return {
    filename: pdfFilename(booking.id, "booking-voucher").replace("-invoice.pdf", "-voucher.pdf"),
    content,
    estimate,
  };
}
