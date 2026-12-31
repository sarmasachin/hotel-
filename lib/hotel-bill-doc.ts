import { formatHotelRupee } from "@/lib/demo-hotel";
import { receiptEmailTemplate } from "@/lib/email-templates";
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
    folio.settledMethod
      ? Array.isArray(folio.splitPayments) && folio.splitPayments.length > 0
        ? `Paid via Split (${folio.splitPayments.map((p) => `${p.method.toUpperCase()} ${formatHotelRupee(p.amount)}`).join(" + ")})`
        : `Paid via ${folio.settledMethod}`
      : input.stayPhase === "active"
        ? "Payment open"
        : "Closed",
    "",
    ...folio.lines.map((line) => `${line.label}: ${formatHotelRupee(line.amount)}`),
    "",
    `Room ${formatHotelRupee(folio.roomCharge)}`,
    `Food ${formatHotelRupee(folio.roomServiceTotal)}`,
    `Extras ${formatHotelRupee(folio.extrasTotal)}`,
    `Subtotal ${formatHotelRupee(folio.subtotal)}`,
    folio.discount && folio.discount > 0
      ? `Discount${folio.discountReason ? ` (${folio.discountReason})` : ""} -${formatHotelRupee(folio.discount)}`
      : "",
    `GST ${folio.taxPercent}% ${formatHotelRupee(folio.tax)}`,
    `Grand total ${folio.grandTotalLabel}`,
    `Advance ${folio.advanceLabel}`,
    `Remaining ${folio.remainingLabel}`,
  ];
  return lines.filter((line, index) => line !== "" || lines[index - 1] !== "").join("\n");
}

export function buildBillEmailHtml(input: BillDocInput) {
  const { hotelName, guest, folio } = input;
  const splitText =
    Array.isArray(folio.splitPayments) && folio.splitPayments.length > 0
      ? `Split (${folio.splitPayments.map((p) => `${p.method.toUpperCase()} ${formatHotelRupee(p.amount)}`).join(" + ")})`
      : folio.settledMethod
        ? folio.settledMethod.toUpperCase()
        : "";
  const statusText = folio.settled
    ? splitText
      ? `Paid · ${splitText}`
      : "Settled"
    : input.stayPhase === "active"
      ? "Open draft"
      : "Final folio";

  return receiptEmailTemplate({
    brandName: hotelName,
    kicker: "Stay invoice",
    title: `${folio.roomLabel} stay bill`,
    billId: folio.billId,
    statusText,
    isSettled: folio.settled,
    metaRows: [
      { label: "Guest", value: guest.name },
      { label: "Mobile", value: guest.phone || "" },
      { label: "Room", value: `${folio.roomLabel} · ${String(folio.roomType)}` },
      { label: "Check-in", value: formatWhen(folio.checkInAt) },
      { label: "Check-out", value: formatWhen(folio.checkOutAt) },
      { label: "Nights", value: String(folio.nights) },
      ...(input.gstin ? [{ label: "GSTIN", value: input.gstin }] : []),
    ],
    itemRows: folio.lines.map((line) => ({
      label: line.qty > 1 ? `${line.label} (${line.qty} × ${formatHotelRupee(line.unit)})` : line.label,
      amount: formatHotelRupee(line.amount),
    })),
    totalsRows: [
      { label: "Subtotal", value: formatHotelRupee(folio.subtotal) },
      ...(folio.discount && folio.discount > 0
        ? [
            {
              label: `Discount${folio.discountReason ? ` (${folio.discountReason})` : ""}`,
              value: `-${formatHotelRupee(folio.discount)}`,
            },
          ]
        : []),
      { label: `GST (${folio.taxPercent}%)`, value: formatHotelRupee(folio.tax) },
      { label: "Advance paid", value: folio.advanceLabel },
      { label: "Remaining", value: folio.remainingLabel },
    ],
    grandTotalLabel: "Grand total",
    grandTotalValue: folio.grandTotalLabel,
    footerNote: `Thank you for staying with ${hotelName}. ${input.reception ? `${input.reception} · ` : ""}Sent via QorMenu.`,
  });
}
