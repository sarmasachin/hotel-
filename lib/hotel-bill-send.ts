import { maskEmail } from "@/lib/demo-hotel";
import type { BillHistoryRecord } from "@/lib/hotel-bill-history";
import { buildBillEmailHtml, buildBillHtml, buildBillText, type BillDocInput } from "@/lib/hotel-bill-doc";
import { buildHotelBillPdf } from "@/lib/hotel-bill-pdf";
import type { FolioPayMethod, StayFolioPublic } from "@/lib/hotel-folio";

function toPayMethod(raw?: string | null): FolioPayMethod | null {
  const m = String(raw || "").trim().toLowerCase();
  if (m === "cash" || m === "upi" || m === "card" || m === "split") return m;
  return null;
}
import { formatHotelRupee } from "@/lib/demo-hotel";
import { getHotelBillingSettings } from "@/lib/hotel-billing-settings";
import { getHotelSettings } from "@/lib/hotel-store";

export function isValidBillEmail(raw?: string | null) {
  const email = String(raw || "").trim().toLowerCase();
  return email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function archivedBillToDocInput(slug: string, bill: BillHistoryRecord, overrideEmail?: string): BillDocInput {
  const settings = getHotelSettings(slug);
  const billing = getHotelBillingSettings(slug);
  const folio: StayFolioPublic = {
    slug: bill.slug || slug,
    roomToken: bill.roomToken || "",
    room: bill.roomLabel,
    roomLabel: bill.roomLabel,
    roomType: bill.roomType || "Standard",
    stayId: bill.stayId,
    checkInAt: bill.checkInAt,
    checkOutAt: bill.checkOutAt,
    guestNameMasked: bill.guestName || "Guest",
    guestEmailMasked: maskEmail(overrideEmail || bill.guestEmail || ""),
    nights: bill.nights,
    nightlyRate: bill.nightlyRate,
    roomCharge: bill.roomCharge,
    roomServiceTotal: bill.roomServiceTotal,
    extrasTotal: bill.extrasTotal,
    subtotal: bill.subtotal,
    discount: bill.discount,
    discountReason: bill.discountReason,
    taxableSubtotal: bill.taxableSubtotal,
    taxPercent: bill.taxPercent,
    tax: bill.tax,
    grandTotal: bill.grandTotal,
    grandTotalLabel: formatHotelRupee(bill.grandTotal),
    advance: bill.advance,
    advanceLabel: formatHotelRupee(bill.advance),
    remaining: Math.max(0, bill.grandTotal - bill.advance),
    remainingLabel: formatHotelRupee(Math.max(0, bill.grandTotal - bill.advance)),
    settled: true,
    settledAt: bill.settledAt,
    settledMethod: toPayMethod(bill.settledMethod),
    splitPayments: bill.splitPayments || [],
    billId: bill.billId,
    lines: bill.lines || [],
  };
  return {
    hotelName: settings?.name || "Hotel",
    hotelPhone: settings?.phone || "",
    hotelAddress: settings?.address || "",
    reception: settings?.reception || "",
    gstin: billing?.gstin || "",
    guest: {
      name: bill.guestName || "Guest",
      phone: bill.guestPhone || "",
      email: (overrideEmail || bill.guestEmail || "").trim().toLowerCase(),
    },
    folio,
    stayPhase: "checked_out",
  };
}

export function renderArchivedBillDocuments(slug: string, bill: BillHistoryRecord, overrideEmail?: string) {
  const input = archivedBillToDocInput(slug, bill, overrideEmail);
  return {
    to: input.guest.email,
    maskedTo: maskEmail(input.guest.email),
    hotelName: input.hotelName,
    roomLabel: bill.roomLabel,
    billId: bill.billId,
    text: buildBillText(input),
    html: buildBillHtml(input),
    emailHtml: buildBillEmailHtml(input),
    pdf: buildHotelBillPdf(input),
  };
}
