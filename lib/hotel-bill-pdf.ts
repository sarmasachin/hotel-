import { formatWhen } from "@/lib/hotel-bill-format";
import type { BillDocInput } from "@/lib/hotel-bill-doc";
import { renderInvoicePdf, type PdfInvoiceLine, type PdfInvoiceTotal } from "@/lib/pdf-invoice";

function rs(amount: number) {
  const n = Math.round(Number(amount) || 0);
  return `Rs. ${n.toLocaleString("en-IN")}`;
}

function shortWordLabel(raw: string, maxLen = 22) {
  const clean = String(raw || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace > 8 ? slice.slice(0, lastSpace) : slice).trim();
}

export function pdfFilename(billId?: string | null, fallback = "invoice") {
  const safe = String(billId || fallback).replace(/[^\w.-]+/g, "_");
  return `${safe}-invoice.pdf`;
}

export function buildHotelBillPdf(input: BillDocInput): { filename: string; content: Buffer } {
  const { hotelName, guest, folio } = input;
  const splitText =
    Array.isArray(folio.splitPayments) && folio.splitPayments.length > 0
      ? `Split (${folio.splitPayments.map((p) => `${p.method.toUpperCase()} ${rs(p.amount)}`).join(" + ")})`
      : folio.settledMethod
        ? folio.settledMethod.toUpperCase()
        : "";

  const statusLabel = folio.settled ? "Paid" : input.stayPhase === "active" ? "Open Bill" : "Final Bill";
  const paymentLines = folio.settled
    ? [
        splitText ? `Paid via ${splitText}` : "Payment settled in full.",
        folio.advance > 0 ? `Advance received: ${rs(folio.advance)}` : "",
        folio.discount > 0 && folio.discountReason ? `Discount note: ${folio.discountReason}` : "",
        folio.billId ? `Invoice Ref: ${folio.billId}` : "",
        `Balance due: ${rs(0)}`,
        "Thank you for choosing us!",
      ].filter(Boolean)
    : [
        `Balance due: ${rs(folio.remaining)}`,
        folio.advance > 0 ? `Advance received: ${rs(folio.advance)}` : "",
        "Please settle remaining balance at Reception.",
      ].filter(Boolean);

  const lines: PdfInvoiceLine[] = folio.lines.map((line) => ({
    description: line.label,
    tag: line.kind === "room" ? "ROOM" : line.kind === "room_service" ? "FOOD" : "EXTRA",
    qty: String(line.qty || 1),
    rate: rs(line.unit),
    amount: rs(line.amount),
  }));

  const totals: PdfInvoiceTotal[] = [
    { label: "Room charges", value: rs(folio.roomCharge) },
    ...(folio.roomServiceTotal > 0 ? [{ label: "Room service", value: rs(folio.roomServiceTotal) }] : []),
    ...(folio.extrasTotal > 0 ? [{ label: "Extra charges", value: rs(folio.extrasTotal) }] : []),
    { label: "Subtotal", value: rs(folio.subtotal), tone: "strong" as const },
    ...(folio.discount > 0
      ? [{ label: `Discount${folio.discountReason ? ` (${shortWordLabel(folio.discountReason, 22)})` : ""}`, value: `-${rs(folio.discount)}`, tone: "discount" as const }]
      : []),
    { label: `GST (${folio.taxPercent}%)`, value: rs(folio.tax) },
  ];

  const issuedAt = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const content = renderInvoicePdf({
    brandName: hotelName,
    brandSublines: [
      input.hotelAddress || "",
      [input.hotelPhone ? `Phone: ${input.hotelPhone}` : "", input.reception || ""].filter(Boolean).join(" | "),
      input.gstin ? `GSTIN: ${input.gstin}` : "",
    ],
    kicker: input.gstin ? "Tax Invoice" : "Stay Invoice",
    billId: folio.billId,
    issuedAt,
    statusLabel,
    isPaid: folio.settled,
    leftMetaTitle: "Billed To",
    leftMetaLines: [
      guest.name || "Guest",
      guest.phone ? `Mobile: ${guest.phone}` : "",
      guest.email || "",
    ].filter(Boolean),
    rightMetaTitle: "Stay Details",
    rightMetaLines: [
      `${folio.roomLabel} | ${folio.roomType}`,
      `Check-in: ${formatWhen(folio.checkInAt)}`,
      `Check-out: ${formatWhen(folio.checkOutAt)}`,
      `Duration: ${folio.nights} night(s)`,
    ],
    lines,
    totals,
    grandTotalLabel: folio.settled ? "Grand Total" : "Total Payable",
    grandTotalValue: rs(folio.grandTotal),
    paymentNoteLines: paymentLines,
    footerLeft: `${hotelName} - Generated electronically, no signature required.`,
    footerRight: "Powered by QorMenu",
  });

  return { filename: pdfFilename(folio.billId, folio.stayId || "stay"), content };
}

export function buildRestaurantBillPdf(input: {
  restaurantName: string;
  tableLabel: string;
  billId?: string | null;
  text: string;
}): { filename: string; content: Buffer } {
  const raw = input.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let gstin = "";
  let orderRef = "";
  let deliverTo = "";
  let grandTotal = "Rs. 0";
  let toPay = "";
  const lines: PdfInvoiceLine[] = [];
  const totals: PdfInvoiceTotal[] = [];

  for (const line of raw) {
    const gm = /GSTIN\s+([0-9A-Z]{8,20})/i.exec(line);
    if (gm) { gstin = gm[1].toUpperCase(); continue; }
    if (/^#/.test(line)) { orderRef = line; continue; }
    const dm = /^Deliver to\s+(.+)$/i.exec(line);
    if (dm) { deliverTo = dm[1].trim(); continue; }
    const tm = /^Total\s+(?:₹|Rs\.?)\s*([\d,]+)/i.exec(line);
    if (tm) { grandTotal = `Rs. ${tm[1]}`; continue; }
    const pm = /^To pay\s+(?:₹|Rs\.?)\s*([\d,]+)/i.exec(line);
    if (pm) { toPay = `Rs. ${pm[1]}`; continue; }
    const sm = /^(Items|GST|Discount|Paid shares)\s+(-?)(?:₹|Rs\.?)\s*([\d,]+)/i.exec(line);
    if (sm) {
      totals.push({
        label: sm[1],
        value: `${sm[2]}Rs. ${sm[3]}`,
        tone: sm[1].toLowerCase() === "discount" ? "discount" : "normal",
      });
      continue;
    }
    const am = /^(.+?)\s+(-?)(?:₹|Rs\.?)\s*([\d,]+.*)$/.exec(line);
    if (am) {
      const fullDesc = am[1].trim();
      const sign = am[2];
      const numStr = am[3].trim();
      const totalNum = Number(numStr.replace(/,/g, ""));
      const qtyMatch = /^(\d+)\s*[x×]\s*(.+)$/i.exec(fullDesc);
      if (qtyMatch && Number.isFinite(totalNum) && Number(qtyMatch[1]) > 0) {
        const q = Number(qtyMatch[1]);
        lines.push({
          description: qtyMatch[2].trim(),
          qty: String(q),
          rate: `${sign}${rs(totalNum / q)}`,
          amount: `${sign}Rs. ${numStr}`,
        });
      } else {
        lines.push({ description: fullDesc, amount: `${sign}Rs. ${numStr}` });
      }
    }
  }

  const isPaid = !toPay || toPay === "Rs. 0";
  if (!isPaid) {
    totals.push({ label: "Balance to pay", value: toPay, tone: "strong" });
  }
  const issuedAt = new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
  }).format(new Date());

  const content = renderInvoicePdf({
    brandName: input.restaurantName,
    brandSublines: [gstin ? `GSTIN: ${gstin}` : "Restaurant & Dining Receipt"],
    kicker: gstin ? "Tax Invoice" : "Dining Receipt",
    billId: input.billId,
    issuedAt,
    statusLabel: isPaid ? "Paid" : "Balance Due",
    isPaid,
    leftMetaTitle: "Order Details",
    leftMetaLines: [input.tableLabel, orderRef, deliverTo ? `Deliver to: ${deliverTo}` : ""].filter(Boolean),
    rightMetaTitle: "Summary",
    rightMetaLines: [`Issued: ${issuedAt}`, input.billId ? `Bill: ${input.billId}` : "Instant Receipt"],
    lines,
    totals,
    grandTotalLabel: "Grand Total",
    grandTotalValue: grandTotal,
    paymentNoteLines: isPaid
      ? ["Payment settled in full.", "Thank you for dining with us!"]
      : [`Balance to pay: ${toPay}`, "Please pay at the counter or table."],
    footerLeft: `${input.restaurantName} - Thank you for dining with us.`,
    footerRight: "Powered by QorMenu",
  });
  return { filename: pdfFilename(input.billId, "dining-bill"), content };
}
