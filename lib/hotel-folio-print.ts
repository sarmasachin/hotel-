import { formatHotelRupee } from "@/lib/demo-hotel";
import type { BillHistoryRecord } from "@/lib/hotel-bill-history";
import { printHotelHtml } from "@/lib/hotel-print";
import { stayBillPrintCss } from "@/lib/hotel-folio-print-css";

function escapeHtml(value: string) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

type PrintableBill = {
  hotelName?: string;
  billId?: string | null;
  roomLabel: string;
  roomType?: string;
  guestName?: string;
  guestNameMasked?: string;
  guestEmailMasked?: string;
  guestPhone?: string;
  stayId: string;
  nights: number;
  taxPercent: number;
  subtotal: number;
  discount?: number;
  discountReason?: string;
  taxableSubtotal?: number;
  tax: number;
  grandTotalLabel: string;
  advanceLabel: string;
  remainingLabel: string;
  settled: boolean;
  settledMethod?: string | null;
  splitPayments?: { method: string; amount: number }[];
  lines: { label: string; amount: number; kind?: string; qty?: number; unit?: number }[];
};

function monogramOf(name: string) {
  const words = name.replace(/[^A-Za-z0-9\s]/g, " ").trim().split(/\s+/).filter((w) => w && w.toLowerCase() !== "the");
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return "HR";
}

function lineTag(kind?: string, label = "") {
  const lower = label.toLowerCase();
  if (kind === "room" || (!kind && /^room\s+\d/i.test(label) && !lower.includes("room service"))) {
    return { text: "ROOM", cls: "tag-room" };
  }
  if (kind === "room_service" || (!kind && lower.includes("room service"))) {
    return { text: "FOOD", cls: "tag-food" };
  }
  if (kind === "extra") return { text: "EXTRA", cls: "tag-extra" };
  return { text: "ITEM", cls: "tag-extra" };
}

function issuedTimestamp() {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

export function buildStayBillPrintHtml(bill: PrintableBill, titleFallback: string, stayPhase = "active") {
  const brand = (bill.hotelName || titleFallback || bill.roomLabel || "Hotel").trim();
  const isHotelNameDistinct = brand.toLowerCase() !== bill.roomLabel.toLowerCase();
  const displayBrand = isHotelNameDistinct ? brand : "Stay Invoice";
  const initials = monogramOf(displayBrand === "Stay Invoice" ? bill.roomLabel : displayBrand);
  const statusBadge = bill.settled
    ? { text: "PAID IN FULL", cls: "badge-paid", seal: "PAID IN FULL" }
    : stayPhase !== "active"
      ? { text: "CLOSED", cls: "badge-closed", seal: "FINAL BILL" }
      : { text: "OPEN BILL", cls: "badge-open", seal: "BALANCE DUE" };

  const payMethodText =
    Array.isArray(bill.splitPayments) && bill.splitPayments.length > 0
      ? `Split (${bill.splitPayments.map((p) => `${escapeHtml(p.method.toUpperCase())} ${escapeHtml(formatHotelRupee(p.amount))}`).join(" + ")})`
      : bill.settledMethod
        ? escapeHtml(bill.settledMethod.toUpperCase())
        : "";

  const rows = bill.lines
    .map((line, i) => {
      const tag = lineTag(line.kind, line.label);
      const qtyText = line.qty ? String(line.qty) : "1";
      const rateText = typeof line.unit === "number" ? formatHotelRupee(line.unit) : formatHotelRupee(line.amount);
      return `<tr class="${i % 2 === 1 ? "zebra" : ""}">
        <td>
          <span class="tag ${tag.cls}">${tag.text}</span>
          <span class="desc">${escapeHtml(line.label)}</span>
        </td>
        <td class="num muted">${escapeHtml(qtyText)}</td>
        <td class="num muted">${escapeHtml(rateText)}</td>
        <td class="num amt">${escapeHtml(formatHotelRupee(line.amount))}</td>
      </tr>`;
    })
    .join("");

  const taxableValue = bill.taxableSubtotal ?? Math.max(0, bill.subtotal - (bill.discount || 0));
  const guestText = bill.guestName || bill.guestNameMasked || "Guest";
  const docTitle = `${bill.billId || "Folio"} · ${bill.roomLabel}`;
  const issued = issuedTimestamp();

  const discountRow =
    bill.discount && bill.discount > 0
      ? `<div class="tot-row discount"><span>Discount${bill.discountReason ? ` (${escapeHtml(bill.discountReason)})` : ""}</span><span>-${escapeHtml(formatHotelRupee(bill.discount))}</span></div>`
      : "";

  const paymentLines = bill.settled
    ? [
        payMethodText ? `Paid via ${payMethodText}` : "Payment settled in full.",
        bill.billId ? `Invoice Ref: ${escapeHtml(bill.billId)}` : "",
        `Advance received: ${escapeHtml(bill.advanceLabel)}`,
        `Balance due: ₹0`,
      ].filter(Boolean)
    : [
        `Balance due: ${escapeHtml(bill.remainingLabel)}`,
        `Advance received: ${escapeHtml(bill.advanceLabel)}`,
        bill.roomLabel ? `Room: ${escapeHtml(bill.roomLabel)}` : "",
        "Please settle the balance at Reception.",
      ].filter(Boolean);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(docTitle)}</title>
  <style>${stayBillPrintCss(bill.settled)}</style>
</head>
<body>
  <div class="sheet">
    <div class="hero">
      <div class="brand-row">
        <div class="monogram">${escapeHtml(initials)}</div>
        <div>
          <p class="kicker">Stay Tax Invoice</p>
          <h1>${escapeHtml(displayBrand)}</h1>
          <p class="hero-sub">${escapeHtml(bill.roomLabel)}${bill.roomType ? ` · ${escapeHtml(bill.roomType)}` : ""} · ${bill.nights} night(s)</p>
        </div>
      </div>
      <div class="hero-right">
        <span class="badge ${statusBadge.cls}">${statusBadge.text}</span>
        <p class="ref">${escapeHtml(bill.billId || bill.stayId)}</p>
        <p class="issued">Issued ${escapeHtml(issued)}</p>
      </div>
    </div>
    <div class="gold-bar"></div>
    <div class="body">
      <div class="meta-card">
        <div>
          <p class="meta-label">Billed To</p>
          <p class="meta-strong">${escapeHtml(guestText)}</p>
          ${bill.guestPhone ? `<p class="meta-line">Mobile: ${escapeHtml(bill.guestPhone)}</p>` : ""}
          ${bill.guestEmailMasked ? `<p class="meta-line">${escapeHtml(bill.guestEmailMasked)}</p>` : ""}
        </div>
        <div>
          <p class="meta-label">Stay &amp; Invoice Details</p>
          <p class="meta-strong">${escapeHtml(bill.roomLabel)}${bill.roomType ? ` · ${escapeHtml(bill.roomType)}` : ""}</p>
          <p class="meta-line">Stay ID: ${escapeHtml(bill.stayId)}</p>
          <p class="meta-line">Duration: ${bill.nights} night${bill.nights === 1 ? "" : "s"}${payMethodText ? ` · ${payMethodText}` : ""}</p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th class="num" style="width:60px">Qty</th>
            <th class="num" style="width:100px">Rate</th>
            <th class="num" style="width:110px">Amount</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <div class="summary">
        <div class="pay-card">
          <div>
            <div class="pay-head">
              <p class="pay-kicker">${bill.settled ? "Payment Received" : "Payment Status"}</p>
              <span class="seal">${statusBadge.seal}</span>
            </div>
            ${paymentLines.map((line) => `<p class="pay-line">${line}</p>`).join("")}
          </div>
          <p class="pay-note">Thank you for staying with us. We look forward to welcoming you again.</p>
        </div>

        <div class="tot-card">
          <div class="tot-inner">
            <div class="tot-row strong"><span>Subtotal</span><span>${escapeHtml(formatHotelRupee(bill.subtotal))}</span></div>
            ${discountRow}
            <div class="tot-row"><span>Taxable value</span><span>${escapeHtml(formatHotelRupee(taxableValue))}</span></div>
            <div class="tot-row"><span>GST (${bill.taxPercent}%)</span><span>${escapeHtml(formatHotelRupee(bill.tax))}</span></div>
          </div>
          <div class="grand">
            <span class="grand-lbl">Grand Total</span>
            <span class="grand-val">${escapeHtml(bill.grandTotalLabel)}</span>
          </div>
          <div class="balance-bar">
            <span>Advance: <strong>${escapeHtml(bill.advanceLabel)}</strong></span>
            <span>Remaining: <strong>${escapeHtml(bill.remainingLabel)}</strong></span>
          </div>
        </div>
      </div>

      <div class="footer">
        <span>Electronic invoice · No signature required.</span>
        <span class="qor">Powered by <strong>QorMenu</strong></span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function printStayBill(bill: PrintableBill, titleFallback: string, stayPhase = "active") {
  return printHotelHtml(buildStayBillPrintHtml(bill, titleFallback, stayPhase));
}

export function printArchivedBill(bill: BillHistoryRecord, hotelName?: string) {
  return printStayBill(
    {
      hotelName,
      billId: bill.billId,
      roomLabel: bill.roomLabel,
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
      grandTotalLabel: formatHotelRupee(bill.grandTotal),
      advanceLabel: formatHotelRupee(bill.advance),
      remainingLabel: "₹0",
      settled: true,
      settledMethod: bill.settledMethod,
      splitPayments: bill.splitPayments,
      lines: bill.lines,
    },
    hotelName || bill.roomLabel,
    "ended",
  );
}
