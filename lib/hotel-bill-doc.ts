import { formatHotelRupee } from "@/lib/demo-hotel";
import type { StayFolioPublic } from "@/lib/hotel-folio";
import { formatWhen } from "@/lib/hotel-bill-format";

export { buildBillHtml } from "@/lib/hotel-bill-html";

export type BillGuestContact = {
  name: string;
  phone: string;
  email: string;
};

export type BillDocInput = {
  hotelName: string;
  hotelPhone?: string;
  hotelAddress?: string;
  reception?: string;
  gstin?: string;
  guest: BillGuestContact;
  folio: StayFolioPublic;
  stayPhase: string;
};

export function billFilename(folio: StayFolioPublic) {
  const id = (folio.billId || folio.stayId || "folio").replace(/[^\w.-]+/g, "_");
  return `${id}-invoice.html`;
}

export function buildBillText(input: BillDocInput) {
  const { hotelName, guest, folio } = input;
  const lines = [
    hotelName,
    input.hotelAddress || "",
    input.hotelPhone ? `Phone ${input.hotelPhone}` : "",
    input.reception || "",
    input.gstin ? `GSTIN ${input.gstin}` : "",
    "",
    `Guest: ${guest.name}`,
    `Mobile: ${guest.phone}`,
    `Email: ${guest.email}`,
    `${folio.roomLabel} · ${folio.roomType}`,
    `Stay ${folio.stayId}`,
    `Check-in ${formatWhen(folio.checkInAt)}`,
    `Check-out ${formatWhen(folio.checkOutAt)}`,
    `${folio.nights} night(s)`,
    folio.billId
      ? `Bill ${folio.billId}`
      : folio.settled
        ? "Settled"
        : input.stayPhase === "active"
          ? "Draft folio"
          : "Closed",
    folio.settledMethod ? `Paid via ${folio.settledMethod}` : input.stayPhase === "active" ? "Payment open" : "Closed",
    "",
    ...folio.lines.map((line) => `${line.label}: ${formatHotelRupee(line.amount)}`),
    "",
    `Room ${formatHotelRupee(folio.roomCharge)}`,
    `Food ${formatHotelRupee(folio.roomServiceTotal)}`,
    `Extras ${formatHotelRupee(folio.extrasTotal)}`,
    `Subtotal ${formatHotelRupee(folio.subtotal)}`,
    `GST ${folio.taxPercent}% ${formatHotelRupee(folio.tax)}`,
    `Grand total ${folio.grandTotalLabel}`,
    `Advance ${folio.advanceLabel}`,
    `Remaining ${folio.remainingLabel}`,
  ];
  return lines.filter((line, index) => line !== "" || lines[index - 1] !== "").join("\n");
}
