type ReportExport = {
  asOf: string;
  occupancyPercent: number;
  roomsTotal: number;
  roomsOccupied: number;
  roomsVacant: number;
  checkInsToday: number;
  checkOutsToday: number;
  housekeepingDirty: number;
  housekeepingCleaning: number;
  housekeepingReady: number;
  pendingKitchen: number;
  roomServiceOrdersToday: number;
  roomServiceSalesTodayLabel: string;
  folioSettledTodayCount: number;
  folioSettledTodayLabel: string;
  folioOpenRemainingLabel: string;
  topItemsToday: { name: string; qty: number }[];
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function hotelReportCsv(reports: ReportExport) {
  const rows = [
    ["Field", "Value"],
    ["As of", reports.asOf],
    ["Occupancy %", reports.occupancyPercent],
    ["Rooms total", reports.roomsTotal],
    ["Occupied", reports.roomsOccupied],
    ["Vacant", reports.roomsVacant],
    ["Check-ins today", reports.checkInsToday],
    ["Check-outs today", reports.checkOutsToday],
    ["Dirty", reports.housekeepingDirty],
    ["Cleaning", reports.housekeepingCleaning],
    ["Ready", reports.housekeepingReady],
    ["Open kitchen", reports.pendingKitchen],
    ["Room service orders today", reports.roomServiceOrdersToday],
    ["Room service sales today", reports.roomServiceSalesTodayLabel],
    ["Folio settled today", reports.folioSettledTodayCount],
    ["Folio settled amount", reports.folioSettledTodayLabel],
    ["Open folio", reports.folioOpenRemainingLabel],
    ...reports.topItemsToday.map((item) => [`Top item ${item.name}`, item.qty]),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}

export function downloadHotelReportCsv(reports: ReportExport) {
  const blob = new Blob([hotelReportCsv(reports)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `hotel-report-${reports.asOf.slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function hotelReportHtml(hotelName: string, reports: ReportExport) {
  const items = reports.topItemsToday
    .map((item) => `<li>${escapeHtml(item.name)}: ${item.qty}</li>`)
    .join("");
  return `<!doctype html><html><head><title>Hotel report</title></head><body>
    <h1>${escapeHtml(hotelName)}</h1>
    <p>Live report · ${escapeHtml(reports.asOf)}</p>
    <p>Occupancy ${reports.occupancyPercent}% · ${reports.roomsOccupied} occupied · ${reports.roomsVacant} vacant</p>
    <p>Check-ins ${reports.checkInsToday} · check-outs ${reports.checkOutsToday}</p>
    <p>Housekeeping ${reports.housekeepingDirty} dirty · ${reports.housekeepingCleaning} cleaning · ${reports.housekeepingReady} ready</p>
    <p>Room service ${reports.roomServiceOrdersToday} orders · ${escapeHtml(reports.roomServiceSalesTodayLabel)}</p>
    <p>Folio settled ${escapeHtml(reports.folioSettledTodayLabel)} · open ${escapeHtml(reports.folioOpenRemainingLabel)}</p>
    <h2>Top items today</h2>
    <ul>${items || "<li>No room-service items today</li>"}</ul>
  </body></html>`;
}

function printHtml(target: Window, html: string) {
  target.document.open();
  target.document.write(html);
  target.document.close();
  target.focus();
  target.print();
}

export function printHotelReport(hotelName: string, reports: ReportExport) {
  const html = hotelReportHtml(hotelName, reports);
  const popup = window.open("", "_blank", "width=720,height=900");
  if (popup) {
    printHtml(popup, html);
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
  printHtml(frame.contentWindow, html);
  window.setTimeout(() => frame.remove(), 1000);
  return true;
}
