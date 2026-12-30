import type { OwnerReport } from "@/lib/owner-reports";

function csvCell(value: string | number | boolean) {
  const text = String(value);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadOwnerReport(report: OwnerReport) {
  const header = ["Order ID", "Table", "Items", "Amount", "Collected shares", "Paid", "Status", "Placed At"];
  const rows = report.analytics.exportRows.map((row) =>
    [
      row.id,
      row.table,
      row.items,
      row.amount,
      row.collected || 0,
      row.paid ? "Paid" : row.collected ? "Partial" : "Unpaid",
      row.status,
      new Date(row.placedAt).toLocaleString("en-IN"),
    ]
      .map(csvCell)
      .join(","),
  );
  const summary = [
    ["Scan Rate", report.analytics.scanRate == null ? "No scans yet" : `${report.analytics.scanRate}%`],
    ["Average Order Value", report.analytics.averageOrderValue],
    ["Total QR Scans", report.analytics.scans],
    ["Returning Customers", report.analytics.returningCustomers],
    ["Repeat Order Rate", `${report.analytics.repeatOrderRate}%`],
    ["Week Orders", report.week.orders],
    ["Week Sales", report.week.salesTotal],
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\n");

  const csv = `${summary}\n\n${header.map(csvCell).join(",")}\n${rows.join("\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${report.slug}-owner-report.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
