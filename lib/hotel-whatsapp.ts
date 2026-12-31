import { formatHotelRupee } from "@/lib/demo-hotel";

export function normalizeIndianWhatsAppPhone(raw?: string | null) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]/.test(digits.slice(2))) return digits;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return "";
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string) {
  const cleaned = normalizeIndianWhatsAppPhone(phone);
  const text = encodeURIComponent(message.trim());
  return cleaned ? `https://wa.me/${cleaned}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function bookingWhatsAppUrl(input: {
  hotelName?: string;
  roomLabel: string;
  guestName: string;
  guestPhone?: string;
  checkIn: string;
  checkOut: string;
  persons?: number;
  mealPlan?: string;
  advance?: number;
}) {
  const lines = [
    `Hello ${input.guestName || "Guest"},`,
    `Your booking at ${input.hotelName || "our hotel"} is confirmed!`,
    "",
    `Room: ${input.roomLabel}`,
    `Check-in: ${input.checkIn}`,
    `Check-out: ${input.checkOut}`,
    `Guests: ${input.persons || 1}`,
    input.mealPlan ? `Meal plan: ${input.mealPlan}` : "",
    input.advance ? `Advance received: ${formatHotelRupee(input.advance)}` : "",
    "",
    "Looking forward to hosting you!",
  ].filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""));
  return buildWhatsAppUrl(input.guestPhone, lines.join("\n"));
}

export function billWhatsAppUrl(input: {
  hotelName?: string;
  roomLabel: string;
  guestName?: string;
  guestPhone?: string;
  billId?: string | null;
  nights?: number;
  subtotal?: number;
  discount?: number;
  taxPercent?: number;
  tax?: number;
  grandTotal: number;
  advance?: number;
  remaining?: number;
  settled?: boolean;
  settledMethod?: string | null;
}) {
  const lines = [
    `Hello ${input.guestName || "Guest"},`,
    `Thank you for staying at ${input.hotelName || "our hotel"}.`,
    "",
    input.billId ? `Bill ID: ${input.billId}` : "",
    `Room: ${input.roomLabel}${input.nights ? ` (${input.nights} night${input.nights === 1 ? "" : "s"})` : ""}`,
    typeof input.subtotal === "number" ? `Subtotal: ${formatHotelRupee(input.subtotal)}` : "",
    input.discount && input.discount > 0 ? `Discount: -${formatHotelRupee(input.discount)}` : "",
    typeof input.tax === "number" ? `GST${typeof input.taxPercent === "number" ? ` (${input.taxPercent}%)` : ""}: ${formatHotelRupee(input.tax)}` : "",
    `Grand total: ${formatHotelRupee(input.grandTotal)}`,
    input.advance && input.advance > 0 ? `Advance: ${formatHotelRupee(input.advance)}` : "",
    input.settled
      ? `Status: Paid${input.settledMethod ? ` (${input.settledMethod})` : ""}`
      : typeof input.remaining === "number"
        ? `Balance due: ${formatHotelRupee(input.remaining)}`
        : "",
  ].filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""));
  return buildWhatsAppUrl(input.guestPhone, lines.join("\n"));
}
