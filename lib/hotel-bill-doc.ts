import { formatHotelRupee } from "@/lib/demo-hotel";
import type { StayFolioPublic } from "@/lib/hotel-folio";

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
  guest: BillGuestContact;
  folio: StayFolioPublic;
  stayPhase: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatWhen(iso: string) {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return iso || "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(at));
}

function formatDateOnly(iso: string) {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(at));
}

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
    "",
    `Guest: ${guest.name}`,
    `Mobile: ${guest.phone}`,
    `Email: ${guest.email}`,
    `${folio.roomLabel} · ${folio.roomType}`,
    `Stay ${folio.stayId}`,
    `Check-in ${formatWhen(folio.checkInAt)}`,
    `Check-out ${formatWhen(folio.checkOutAt)}`,
    `${folio.nights} night(s)`,
    folio.billId ? `Bill ${folio.billId}` : "Draft folio",
    folio.settledMethod ? `Paid via ${folio.settledMethod}` : "Payment open",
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

function sectionRows(
  title: string,
  lines: StayFolioPublic["lines"],
  emptyLabel: string,
) {
  if (lines.length === 0) {
    return `
      <section class="block">
        <h3>${escapeHtml(title)}</h3>
        <p class="empty">${escapeHtml(emptyLabel)}</p>
      </section>`;
  }
  const rows = lines
    .map(
      (line) => `
      <tr>
        <td>
          <span class="line-label">${escapeHtml(line.label)}</span>
          ${line.qty > 1 ? `<span class="line-meta">Qty ${line.qty} · ${escapeHtml(formatHotelRupee(line.unit))} each</span>` : ""}
        </td>
        <td class="amt">${escapeHtml(formatHotelRupee(line.amount))}</td>
      </tr>`,
    )
    .join("");
  return `
    <section class="block">
      <h3>${escapeHtml(title)}</h3>
      <table>${rows}</table>
    </section>`;
}

export function buildBillHtml(input: BillDocInput) {
  const { hotelName, guest, folio } = input;
  const roomLines = folio.lines.filter((line) => line.kind === "room");
  const foodLines = folio.lines.filter((line) => line.kind === "room_service");
  const extraLines = folio.lines.filter((line) => line.kind === "extra");
  const status = folio.settled
    ? `Settled${folio.settledMethod ? ` · ${folio.settledMethod.toUpperCase()}` : ""}${
        folio.settledAt ? ` · ${formatWhen(folio.settledAt)}` : ""
      }`
    : input.stayPhase === "active"
      ? "Open draft"
      : "Final folio";
  const issued = folio.settledAt ? formatDateOnly(folio.settledAt) : formatDateOnly(new Date().toISOString());

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>${escapeHtml(folio.billId || "Stay invoice")} · ${escapeHtml(folio.roomLabel)}</title>
  <style>
    :root {
      --ink: #15201c;
      --muted: #5a6a62;
      --line: #d5ddd8;
      --accent: #9a7b4f;
      --pine: #2f4a3e;
      --paper: #ffffff;
      --wash: #f4f7f5;
    }
    * { box-sizing: border-box; }
    @page { size: A4; margin: 14mm 14mm 16mm; }
    html, body { margin: 0; padding: 0; }
    body {
      font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
      color: var(--ink);
      background: #e8eeeb;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      width: 210mm;
      max-width: 100%;
      min-height: 297mm;
      margin: 18px auto;
      background: var(--paper);
      padding: 18mm 16mm 16mm;
      box-shadow: 0 18px 50px rgba(21,32,28,0.12);
    }
    .topbar {
      display: flex;
      justify-content: space-between;
      gap: 24px;
      align-items: flex-start;
      padding-bottom: 18px;
      border-bottom: 2px solid var(--pine);
    }
    .brand-kicker {
      margin: 0;
      font-size: 10px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: var(--accent);
      font-weight: 700;
    }
    .brand-name {
      margin: 8px 0 0;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 28px;
      line-height: 1.1;
      letter-spacing: -0.02em;
      color: var(--pine);
    }
    .brand-meta {
      margin: 8px 0 0;
      font-size: 12px;
      line-height: 1.55;
      color: var(--muted);
      max-width: 280px;
    }
    .invoice-meta { text-align: right; }
    .invoice-meta .doc-type {
      margin: 0;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 22px;
      color: var(--ink);
    }
    .badge {
      display: inline-block;
      margin-top: 8px;
      padding: 5px 10px;
      border-radius: 999px;
      background: ${folio.settled ? "rgba(47,74,62,0.12)" : "rgba(154,123,79,0.14)"};
      color: ${folio.settled ? "var(--pine)" : "#6e5533"};
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .meta-lines {
      margin-top: 10px;
      font-size: 12px;
      color: var(--muted);
      line-height: 1.6;
    }
    .meta-lines strong { color: var(--ink); font-weight: 650; }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      margin-top: 22px;
    }
    .card {
      background: var(--wash);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 14px 16px;
    }
    .card h2 {
      margin: 0;
      font-size: 11px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--muted);
      font-weight: 700;
    }
    .card p {
      margin: 8px 0 0;
      font-size: 13px;
      line-height: 1.55;
      color: var(--ink);
    }
    .card .name {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 18px;
      margin-top: 6px;
    }
    .block { margin-top: 22px; }
    .block h3 {
      margin: 0 0 8px;
      font-size: 11px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--accent);
      font-weight: 700;
    }
    table { width: 100%; border-collapse: collapse; }
    td {
      padding: 11px 0;
      border-bottom: 1px solid var(--line);
      font-size: 13px;
      vertical-align: top;
    }
    td.amt {
      text-align: right;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      font-weight: 650;
      padding-left: 16px;
    }
    .line-label { display: block; color: var(--ink); }
    .line-meta { display: block; margin-top: 3px; font-size: 11px; color: var(--muted); }
    .empty { margin: 0; font-size: 13px; color: var(--muted); }
    .totals-wrap {
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: 18px;
      margin-top: 24px;
      align-items: start;
    }
    .note {
      font-size: 12px;
      line-height: 1.55;
      color: var(--muted);
      margin: 0;
    }
    .totals {
      border: 1px solid var(--line);
      border-radius: 14px;
      overflow: hidden;
      background: #fff;
    }
    .tot-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      font-size: 13px;
      border-bottom: 1px solid var(--line);
      color: var(--muted);
    }
    .tot-row span:last-child {
      color: var(--ink);
      font-variant-numeric: tabular-nums;
      font-weight: 650;
    }
    .tot-row.grand {
      background: var(--pine);
      color: #f7faf8;
      border-bottom: none;
      font-size: 15px;
      padding: 14px;
    }
    .tot-row.grand span:last-child { color: #fff; font-size: 18px; }
    .tot-row.em { background: var(--wash); }
    .footer {
      margin-top: 28px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
      display: flex;
      justify-content: space-between;
      gap: 16px;
      font-size: 11px;
      color: var(--muted);
      line-height: 1.5;
    }
    .print-hint {
      text-align: center;
      font-size: 12px;
      color: var(--muted);
      margin: 0 0 10px;
    }
    @media print {
      body { background: #fff; }
      .sheet {
        width: auto;
        min-height: auto;
        margin: 0;
        padding: 0;
        box-shadow: none;
      }
      .print-hint { display: none; }
    }
    @media screen and (max-width: 820px) {
      .sheet { width: auto; margin: 0; min-height: auto; padding: 24px 18px 32px; box-shadow: none; }
      .grid-2, .totals-wrap, .topbar { grid-template-columns: 1fr; display: grid; }
      .invoice-meta { text-align: left; }
    }
  </style>
</head>
<body>
  <p class="print-hint">Tip: use Print → Save as PDF for a clean guest invoice.</p>
  <article class="sheet">
    <header class="topbar">
      <div>
        <p class="brand-kicker">Property invoice</p>
        <h1 class="brand-name">${escapeHtml(hotelName)}</h1>
        <p class="brand-meta">
          ${escapeHtml(input.hotelAddress || "")}${input.hotelAddress ? "<br/>" : ""}
          ${input.hotelPhone ? `Phone ${escapeHtml(input.hotelPhone)}<br/>` : ""}
          ${escapeHtml(input.reception || "")}
        </p>
      </div>
      <div class="invoice-meta">
        <p class="doc-type">Stay bill</p>
        <span class="badge">${escapeHtml(status)}</span>
        <div class="meta-lines">
          <div><strong>Bill</strong> ${escapeHtml(folio.billId || "Draft")}</div>
          <div><strong>Issued</strong> ${escapeHtml(issued)}</div>
          <div><strong>Room</strong> ${escapeHtml(folio.roomLabel)}</div>
          <div><strong>Nights</strong> ${folio.nights}</div>
        </div>
      </div>
    </header>

    <div class="grid-2">
      <section class="card">
        <h2>Bill to</h2>
        <p class="name">${escapeHtml(guest.name)}</p>
        <p>
          Mobile ${escapeHtml(guest.phone || "—")}<br/>
          Email ${escapeHtml(guest.email || "—")}
        </p>
      </section>
      <section class="card">
        <h2>Stay</h2>
        <p>
          ${escapeHtml(folio.roomLabel)} · ${escapeHtml(String(folio.roomType))}<br/>
          Stay ID ${escapeHtml(folio.stayId)}<br/>
          Check-in ${escapeHtml(formatWhen(folio.checkInAt))}<br/>
          Check-out ${escapeHtml(formatWhen(folio.checkOutAt))}
        </p>
      </section>
    </div>

    ${sectionRows("Room charges", roomLines, "No room charge")}
    ${sectionRows("Food / room service", foodLines, "No food orders on this stay")}
    ${extraLines.length ? sectionRows("Extras", extraLines, "No extras") : ""}

    <div class="totals-wrap">
      <p class="note">
        Room nights, room-service food charged to the room, and extras are included above.
        GST ${folio.taxPercent}% is calculated on the subtotal. Please keep this invoice for your records.
      </p>
      <div class="totals">
        <div class="tot-row"><span>Room</span><span>${escapeHtml(formatHotelRupee(folio.roomCharge))}</span></div>
        <div class="tot-row"><span>Food</span><span>${escapeHtml(formatHotelRupee(folio.roomServiceTotal))}</span></div>
        <div class="tot-row"><span>Extras</span><span>${escapeHtml(formatHotelRupee(folio.extrasTotal))}</span></div>
        <div class="tot-row"><span>Subtotal</span><span>${escapeHtml(formatHotelRupee(folio.subtotal))}</span></div>
        <div class="tot-row"><span>GST ${folio.taxPercent}%</span><span>${escapeHtml(formatHotelRupee(folio.tax))}</span></div>
        <div class="tot-row grand"><span>Grand total</span><span>${escapeHtml(folio.grandTotalLabel)}</span></div>
        <div class="tot-row em"><span>Advance paid</span><span>${escapeHtml(folio.advanceLabel)}</span></div>
        <div class="tot-row em"><span>Remaining</span><span>${escapeHtml(folio.remainingLabel)}</span></div>
      </div>
    </div>

    <footer class="footer">
      <div>Thank you for staying with ${escapeHtml(hotelName)}.</div>
      <div style="text-align:right">Guest copy · Generated for hotel records</div>
    </footer>
  </article>
</body>
</html>`;
}
