import { formatHotelRupee } from "@/lib/demo-hotel";
import type { BillHistoryRecord } from "@/lib/hotel-bill-history";
import { printHotelHtml } from "@/lib/hotel-print";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

type PrintableBill = {
  billId?: string | null;
  roomLabel: string;
  guestName?: string;
  guestNameMasked?: string;
  guestEmailMasked?: string;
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
  lines: { label: string; amount: number }[];
};

export function printStayBill(bill: PrintableBill, titleFallback: string, stayPhase = "active") {
  const rows = bill.lines
    .map(
      (line) =>
        `<tr><td>${escapeHtml(line.label)}</td><td style="text-align:right">${escapeHtml(
          formatHotelRupee(line.amount),
        )}</td></tr>`,
    )
    .join("");
  const status = bill.settled
    ? bill.billId
      ? `Bill ${escapeHtml(bill.billId)}`
      : "Settled"
    : stayPhase !== "active"
      ? "Closed"
      : bill.billId
        ? `Bill ${escapeHtml(bill.billId)}`
        : "Draft folio";
  const splitLine =
    Array.isArray(bill.splitPayments) && bill.splitPayments.length > 0
      ? ` · Split (${bill.splitPayments.map((p) => `${escapeHtml(p.method.toUpperCase())} ${escapeHtml(formatHotelRupee(p.amount))}`).join(" + ")})`
      : bill.settledMethod
        ? ` · Paid ${escapeHtml(bill.settledMethod.toUpperCase())}`
        : "";
  const discountLine =
    bill.discount && bill.discount > 0
      ? `<p class="tot">Discount${bill.discountReason ? ` (${escapeHtml(bill.discountReason)})` : ""}: -${escapeHtml(formatHotelRupee(bill.discount))}</p>`
      : "";
  const guestText = bill.guestName || bill.guestNameMasked || "Guest";
  const html = `<!doctype html><html><head><title>${escapeHtml(bill.billId || "Folio")} · ${escapeHtml(
    titleFallback,
  )}</title>
    <style>
      body{font-family:Georgia,serif;padding:24px;color:#111}
      h1{font-size:22px;margin:0 0 8px}
      table{width:100%;border-collapse:collapse;margin-top:16px}
      td{padding:8px 0;border-bottom:1px solid #ddd;font-size:14px}
      .meta{color:#555;font-size:13px;line-height:1.5}
      .tot{font-size:16px;font-weight:700;margin-top:10px}
    </style></head><body>
    <h1>${escapeHtml(bill.roomLabel)} stay bill</h1>
    <div class="meta">
      Guest ${escapeHtml(guestText)}${bill.guestEmailMasked ? ` · ${escapeHtml(bill.guestEmailMasked)}` : ""}<br/>
      Stay ${escapeHtml(bill.stayId)} · ${bill.nights} night(s)<br/>
      ${status}${splitLine}
    </div>
    <table>${rows}</table>
    <p class="tot">Subtotal ${escapeHtml(formatHotelRupee(bill.subtotal))}</p>
    ${discountLine}
    <p class="tot">Taxable ${escapeHtml(formatHotelRupee(bill.taxableSubtotal ?? bill.subtotal - (bill.discount || 0)))}</p>
    <p class="tot">GST ${bill.taxPercent}% ${escapeHtml(formatHotelRupee(bill.tax))}</p>
    <p class="tot">Grand total ${escapeHtml(bill.grandTotalLabel)}</p>
    <p class="tot">Advance ${escapeHtml(bill.advanceLabel)} · Remaining ${escapeHtml(bill.remainingLabel)}</p>
    </body></html>`;
  return printHotelHtml(html);
}

export function printArchivedBill(bill: BillHistoryRecord) {
  return printStayBill(
    {
      billId: bill.billId,
      roomLabel: bill.roomLabel,
      guestName: bill.guestName,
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
    bill.roomLabel,
    "ended",
  );
}
