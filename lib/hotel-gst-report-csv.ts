export type GstReportRange = "7d" | "30d" | "month" | "custom";

export type GstDailyRow = {
  date: string;
  bills: number;
  taxableSubtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  roomServiceOrders: number;
  roomServiceSales: number;
};

export type HotelGstReport = {
  range: GstReportRange;
  from: string;
  to: string;
  billsCount: number;
  grossSubtotal: number;
  discountTotal: number;
  taxableSubtotal: number;
  gstTotal: number;
  grandTotal: number;
  grandTotalLabel: string;
  gstTotalLabel: string;
  taxableSubtotalLabel: string;
  discountTotalLabel: string;
  payments: {
    cash: number;
    upi: number;
    card: number;
  };
  roomServiceOrders: number;
  roomServiceSales: number;
  roomServiceSalesLabel: string;
  days: GstDailyRow[];
};

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function hotelGstReportCsv(report: HotelGstReport) {
  const rows: (string | number)[][] = [
    ["Report", "GST & Revenue Summary"],
    ["From", report.from],
    ["To", report.to],
    ["Settled Bills", report.billsCount],
    ["Gross Subtotal", report.grossSubtotal],
    ["Discounts", report.discountTotal],
    ["Taxable Subtotal", report.taxableSubtotal],
    ["GST Collected", report.gstTotal],
    ["Grand Total", report.grandTotal],
    ["Cash Collected", report.payments.cash],
    ["UPI Collected", report.payments.upi],
    ["Card Collected", report.payments.card],
    ["Room Service Orders", report.roomServiceOrders],
    ["Room Service Sales", report.roomServiceSales],
    [],
    ["Date", "Bills", "Taxable Subtotal", "Discount", "GST", "Grand Total", "RS Orders", "RS Sales"],
    ...report.days.map((d) => [
      d.date,
      d.bills,
      d.taxableSubtotal,
      d.discount,
      d.tax,
      d.grandTotal,
      d.roomServiceOrders,
      d.roomServiceSales,
    ]),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inr(value: number) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export function printHotelGstReport(hotelName: string, report: HotelGstReport) {
  const rows = report.days
    .map(
      (d) =>
        `<tr><td>${escapeHtml(d.date)}</td><td>${d.bills}</td><td>${escapeHtml(inr(d.taxableSubtotal))}</td><td>${escapeHtml(inr(d.discount))}</td><td>${escapeHtml(inr(d.tax))}</td><td><strong>${escapeHtml(inr(d.grandTotal))}</strong></td><td>${escapeHtml(inr(d.roomServiceSales))}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><head><title>GST Report · ${escapeHtml(report.from)} to ${escapeHtml(report.to)}</title>
    <style>
      body{font-family:Arial,sans-serif;padding:24px;color:#111}
      h1{font-size:20px;margin:0 0 6px}
      .meta{color:#555;font-size:13px;margin:0 0 16px}
      .grid{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:16px;font-size:13px}
      .box{border:1px solid #ddd;border-radius:8px;padding:10px 14px}
      table{width:100%;border-collapse:collapse;font-size:13px}
      th,td{padding:8px;border-bottom:1px solid #e5e5e5;text-align:left}
      th{background:#f5f5f5}
    </style></head><body>
    <h1>${escapeHtml(hotelName || "Hotel")} — GST &amp; Revenue Report</h1>
    <p class="meta">Period (IST): ${escapeHtml(report.from)} to ${escapeHtml(report.to)} · ${report.billsCount} settled bill(s)</p>
    <div class="grid">
      <div class="box">Taxable: <strong>${escapeHtml(report.taxableSubtotalLabel)}</strong></div>
      <div class="box">Discounts: <strong>${escapeHtml(report.discountTotalLabel)}</strong></div>
      <div class="box">GST: <strong>${escapeHtml(report.gstTotalLabel)}</strong></div>
      <div class="box">Grand Total: <strong>${escapeHtml(report.grandTotalLabel)}</strong></div>
      <div class="box">Cash: <strong>${escapeHtml(inr(report.payments.cash))}</strong> · UPI: <strong>${escapeHtml(inr(report.payments.upi))}</strong> · Card: <strong>${escapeHtml(inr(report.payments.card))}</strong></div>
      <div class="box">Room Service: <strong>${escapeHtml(report.roomServiceSalesLabel)}</strong> (${report.roomServiceOrders} orders)</div>
    </div>
    <table>
      <thead><tr><th>Date (IST)</th><th>Bills</th><th>Taxable</th><th>Discount</th><th>GST</th><th>Total</th><th>RS Sales</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="7">No records in this range.</td></tr>'}</tbody>
    </table>
    </body></html>`;
  const popup = window.open("", "_blank", "width=860,height=900");
  if (popup) {
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    popup.print();
    return true;
  }
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  if (!frame.contentWindow) {
    frame.remove();
    return false;
  }
  frame.contentWindow.document.open();
  frame.contentWindow.document.write(html);
  frame.contentWindow.document.close();
  frame.contentWindow.focus();
  frame.contentWindow.print();
  window.setTimeout(() => frame.remove(), 1000);
  return true;
}
