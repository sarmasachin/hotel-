import type { SendBillTarget } from "@/components/hotel/HotelSendBillModal";
import { billWhatsAppUrl } from "@/lib/hotel-whatsapp";
import { printArchivedBill, printStayBill } from "@/lib/hotel-folio-print";
import {
  formatBillDateTime,
  formatBillInr,
  formatMethodText,
  istDateKey,
  type UnifiedBill,
} from "@/components/hotel/hotel-bills-utils";

export function billPdfHref(slug: string, bill: UnifiedBill) {
  const params = new URLSearchParams({ slug, format: "pdf" });
  if (bill.kind === "archived" && bill.billId) params.set("billId", bill.billId);
  else params.set("token", bill.roomToken);
  return `/api/hotel-owner/bills?${params.toString()}`;
}

export function billToSendTarget(slug: string, hotelName: string, bill: UnifiedBill): SendBillTarget {
  return {
    slug,
    endpoint: "/api/hotel-owner/bills",
    billId: bill.kind === "archived" ? bill.billId : null,
    roomToken: bill.roomToken,
    hotelName,
    roomLabel: bill.roomLabel,
    guestName: bill.guestName,
    guestPhone: bill.guestPhone,
    guestEmail: bill.guestEmail,
    nights: bill.nights,
    subtotal: bill.subtotal,
    discount: bill.discount,
    taxPercent: bill.taxPercent,
    tax: bill.tax,
    grandTotal: bill.grandTotal,
    grandTotalLabel: formatBillInr(bill.grandTotal),
    advance: bill.advance,
    remaining: bill.remaining,
    settled: bill.settled,
    settledMethod: formatMethodText(bill),
    lines: bill.lines,
  };
}

export function billToWaUrl(hotelName: string, bill: UnifiedBill) {
  return billWhatsAppUrl({
    hotelName,
    roomLabel: bill.roomLabel,
    guestName: bill.guestName,
    guestPhone: bill.guestPhone,
    billId: bill.billId,
    nights: bill.nights,
    subtotal: bill.subtotal,
    discount: bill.discount,
    taxPercent: bill.taxPercent,
    tax: bill.tax,
    grandTotal: bill.grandTotal,
    advance: bill.advance,
    remaining: bill.remaining,
    settled: bill.settled,
    settledMethod: formatMethodText(bill),
    lines: bill.lines,
  });
}

export function printUnifiedBill(bill: UnifiedBill, hotelName: string) {
  if (bill.kind === "archived" && bill.rawArchived) {
    return printArchivedBill(bill.rawArchived, hotelName);
  }
  return printStayBill(
    {
      hotelName,
      billId: bill.billId,
      roomLabel: bill.roomLabel,
      roomType: bill.roomType,
      guestName: bill.guestName,
      guestPhone: bill.guestPhone,
      stayId: bill.stayId,
      nights: bill.nights,
      taxPercent: bill.taxPercent,
      subtotal: bill.subtotal,
      discount: bill.discount,
      discountReason: bill.discountReason,
      taxableSubtotal: bill.taxableSubtotal,
      tax: bill.tax,
      grandTotalLabel: formatBillInr(bill.grandTotal),
      advanceLabel: formatBillInr(bill.advance),
      remainingLabel: formatBillInr(bill.remaining),
      settled: bill.settled,
      settledMethod: bill.settledMethod,
      splitPayments: bill.splitPayments,
      lines: bill.lines,
    },
    hotelName,
    bill.kind === "open" ? "active" : "ended",
  );
}

function csvCell(value: string | number) {
  const s = String(value ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportBillsCsv(bills: UnifiedBill[], hotelName: string) {
  const header = [
    "Status",
    "Bill ID",
    "Settled / Check-in",
    "Room",
    "Room Type",
    "Guest",
    "Mobile",
    "Email",
    "Nights",
    "Room Charge",
    "Food / Room Service",
    "Extras",
    "Discount",
    "GST",
    "Grand Total",
    "Advance",
    "Balance Due",
    "Payment Mode",
  ];
  const rows = bills.map((b) => [
    b.settled ? "Settled" : "Open",
    b.billId || "LIVE",
    b.settled ? formatBillDateTime(b.settledAt) : formatBillDateTime(b.checkInAt),
    b.roomLabel,
    b.roomType,
    b.guestName,
    b.guestPhone,
    b.guestEmail,
    b.nights,
    b.roomCharge,
    b.roomServiceTotal,
    b.extrasTotal,
    b.discount,
    b.tax,
    b.grandTotal,
    b.advance,
    b.remaining,
    formatMethodText(b),
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const slugName = (hotelName || "hotel").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  a.href = url;
  a.download = `${slugName || "hotel"}-bills-${istDateKey()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
