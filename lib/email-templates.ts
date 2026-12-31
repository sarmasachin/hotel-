const FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';

export function escapeMailHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(url?: string) {
  const raw = String(url || "").trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(raw)) return escapeMailHtml(raw);
  return "https://qormenu.com";
}

function shell(opts: {
  preheader: string;
  brand: string;
  kicker: string;
  title: string;
  badgeText?: string;
  badgeTone?: "ok" | "brand" | "warn";
  bodyHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
  footerNote?: string;
}) {
  const badgeStyle =
    opts.badgeTone === "warn"
      ? "background:#FFFBEB;color:#92400E;border:1px solid #FDE68A;"
      : opts.badgeTone === "brand"
        ? "background:#EEF2FF;color:#3730A3;border:1px solid #C7D2FE;"
        : "background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0;";

  const badge = opts.badgeText
    ? `<span style="display:inline-block;margin-top:10px;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;${badgeStyle}">${escapeMailHtml(opts.badgeText)}</span>`
    : "";

  const cta =
    opts.ctaLabel && opts.ctaHref
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 4px;">
          <tr>
            <td align="center" bgcolor="#6366F1" style="border-radius:999px;">
              <a href="${safeHref(opts.ctaHref)}" target="_blank" style="display:inline-block;padding:12px 26px;font-family:${FONT};font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;">${escapeMailHtml(opts.ctaLabel)}</a>
            </td>
          </tr>
        </table>`
      : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="color-scheme" content="light"/>
  <title>${escapeMailHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F6FB;font-family:${FONT};color:#111827;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeMailHtml(opts.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F4F6FB;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#13162B;padding:26px 28px;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#C7D2FE;">${escapeMailHtml(opts.kicker)}</p>
              <p style="margin:8px 0 0;font-size:22px;font-weight:700;letter-spacing:-0.02em;color:#FFFFFF;line-height:1.25;">${escapeMailHtml(opts.brand)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 24px;">
              <h1 style="margin:0;font-size:21px;font-weight:700;color:#111827;line-height:1.3;">${escapeMailHtml(opts.title)}</h1>
              ${badge}
              <div style="margin-top:16px;font-size:14px;line-height:1.6;color:#334155;">
                ${opts.bodyHtml}
              </div>
              ${cta}
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8FAFC;border-top:1px solid #EEF2F7;padding:18px 28px;font-size:12px;line-height:1.55;color:#64748B;">
              ${escapeMailHtml(opts.footerNote || "Sent securely by QorMenu · Need help? Reply to support@qormenu.com")}
            </td>
          </tr>
        </table>
        <p style="margin:14px 0 0;font-size:11px;color:#94A3B8;text-align:center;">© ${new Date().getFullYear()} QorMenu · Hospitality &amp; Restaurant OS</p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function kvRows(rows: { label: string; value: string }[]) {
  const clean = rows.filter((r) => r.value.trim() !== "");
  if (clean.length === 0) return "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;">
    ${clean
      .map(
        (r, i) => `<tr>
          <td style="padding:10px 14px;font-size:13px;color:#64748B;${i > 0 ? "border-top:1px solid #EEF2F7;" : ""}">${escapeMailHtml(r.label)}</td>
          <td align="right" style="padding:10px 14px;font-size:13px;font-weight:600;color:#111827;${i > 0 ? "border-top:1px solid #EEF2F7;" : ""}">${escapeMailHtml(r.value)}</td>
        </tr>`,
      )
      .join("")}
  </table>`;
}

export function otpEmailTemplate(input: {
  brand?: string;
  kicker: string;
  title: string;
  intro: string;
  code: string;
  expiresText?: string;
  note?: string;
}) {
  const bodyHtml = `
    <p style="margin:0 0 18px;">${escapeMailHtml(input.intro)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 18px;">
      <tr>
        <td align="center" style="background-color:#F5F3FF;border:2px dashed #C7D2FE;border-radius:14px;padding:18px 16px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#4F46E5;">One-Time Code</p>
          <p style="margin:0;font-size:34px;font-weight:800;letter-spacing:8px;color:#13162B;font-variant-numeric:tabular-nums;">${escapeMailHtml(input.code)}</p>
        </td>
      </tr>
    </table>
    <p style="margin:0 0 8px;font-size:13px;color:#475569;"><strong>${escapeMailHtml(input.expiresText || "Expires in 10 minutes.")}</strong></p>
    <p style="margin:0;font-size:12px;color:#64748B;">${escapeMailHtml(input.note || "For your security, never share this code with anyone.")}</p>
  `;
  return shell({
    preheader: `Your verification code is ${input.code}. ${input.expiresText || "Expires in 10 minutes."}`,
    brand: input.brand || "QorMenu",
    kicker: input.kicker,
    title: input.title,
    badgeText: "Security verification",
    badgeTone: "brand",
    bodyHtml,
  });
}

export function welcomeEmailTemplate(input: {
  ownerName: string;
  venueName: string;
  venueType: "hotel" | "restaurant";
  slug: string;
  loginUrl?: string;
}) {
  const isHotel = input.venueType === "hotel";
  const url = input.loginUrl || "https://qormenu.com/login";
  const steps = isHotel
    ? [
        ["1. Add your rooms & rates", "Set room types, GST %, weekend/seasonal pricing, and Wi-Fi details."],
        ["2. Print door QR stickers", "Download forever room QRs for instant guest check-in & room service."],
        ["3. Manage live operations", "Track stays, housekeeping requests, split-payment bills, and GST reports."],
      ]
    : [
        ["1. Add menu & prices", "Upload dishes, photos, categories, and mark sold-out items live."],
        ["2. Print table QR codes", "Guests scan from their table to order and pay smoothly."],
        ["3. Track kitchen & bills", "Run live orders across kitchen, reception, waiter, and owner views."],
      ];

  const stepsHtml = steps
    .map(
      ([head, desc], idx) => `<tr>
        <td style="padding:12px 14px;${idx > 0 ? "border-top:1px solid #EEF2F7;" : ""}">
          <p style="margin:0;font-size:13px;font-weight:700;color:#111827;">${escapeMailHtml(head)}</p>
          <p style="margin:4px 0 0;font-size:12px;color:#64748B;line-height:1.5;">${escapeMailHtml(desc)}</p>
        </td>
      </tr>`,
    )
    .join("");

  const bodyHtml = `
    <p style="margin:0 0 12px;">Hi <strong>${escapeMailHtml(input.ownerName || "Owner")}</strong>,</p>
    <p style="margin:0 0 16px;">Welcome to <strong>QorMenu</strong>! Your ${isHotel ? "hotel" : "restaurant"} workspace <strong>${escapeMailHtml(input.venueName)}</strong> is verified and ready to use.</p>
    ${kvRows([
      { label: isHotel ? "Hotel" : "Restaurant", value: input.venueName },
      { label: "Workspace ID", value: input.slug },
      { label: "Plan status", value: isHotel ? "Free trial active" : "Active" },
    ])}
    <p style="margin:18px 0 8px;font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#4F46E5;">Quick start checklist</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:12px;">
      ${stepsHtml}
    </table>
  `;

  return shell({
    preheader: `Welcome to QorMenu — ${input.venueName} is ready!`,
    brand: "QorMenu",
    kicker: isHotel ? "Hotel OS · Welcome" : "Restaurant OS · Welcome",
    title: `Welcome aboard, ${input.venueName}!`,
    badgeText: "Account ready",
    badgeTone: "ok",
    bodyHtml,
    ctaLabel: "Open Owner Dashboard →",
    ctaHref: url,
    footerNote: "Questions setting up rooms, menus, or staff? Reply directly to support@qormenu.com.",
  });
}

export function bookingConfirmationEmailTemplate(input: {
  hotelName: string;
  bookingId?: string;
  guestName: string;
  roomLabel: string;
  checkIn: string;
  checkOut: string;
  checkInTime?: string;
  checkOutTime?: string;
  nights?: number;
  persons?: number;
  mealPlan?: string;
  estimatedTotal?: number;
  advance?: number;
  balanceDue?: number;
  extraService?: string;
  hotelAddress?: string;
  hotelPhone?: string;
  reception?: string;
  summaryText?: string;
}) {
  const inr = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
  const details = kvRows([
    { label: "Booking ID", value: input.bookingId || "" },
    { label: "Guest", value: input.guestName },
    { label: "Room", value: input.roomLabel },
    { label: "Check-in", value: `${input.checkIn}${input.checkInTime ? ` (${input.checkInTime})` : ""}` },
    { label: "Check-out", value: `${input.checkOut}${input.checkOutTime ? ` (${input.checkOutTime})` : ""}` },
    { label: "Duration", value: input.nights ? `${input.nights} night${input.nights === 1 ? "" : "s"}` : "" },
    { label: "Guests", value: input.persons ? String(input.persons) : "" },
    { label: "Meal plan", value: input.mealPlan || "" },
    { label: "Estimated total", value: input.estimatedTotal && input.estimatedTotal > 0 ? inr(input.estimatedTotal) : "" },
    { label: "Advance paid", value: input.advance && input.advance > 0 ? inr(input.advance) : "" },
    { label: "Balance at check-in", value: typeof input.balanceDue === "number" && input.estimatedTotal ? inr(input.balanceDue) : "" },
    { label: "Extra service", value: input.extraService || "" },
    { label: "Hotel address", value: input.hotelAddress || "" },
    { label: "Phone", value: input.hotelPhone || "" },
    { label: "Reception", value: input.reception || "" },
  ]);

  const bodyHtml = `
    <p style="margin:0 0 12px;">Hello <strong>${escapeMailHtml(input.guestName || "Guest")}</strong>,</p>
    <p style="margin:0 0 8px;">Your reservation at <strong>${escapeMailHtml(input.hotelName)}</strong> is confirmed. Your PDF booking voucher is attached below.</p>
    ${input.roomLabel ? details : `<p style="margin:12px 0;padding:14px;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;">${escapeMailHtml(input.summaryText || "")}</p>`}
    <p style="margin:12px 0 0;font-size:12px;color:#64748B;">Please carry a valid government photo ID at check-in. Early check-in / cancellation requests are handled directly by Reception. Scan your room QR after check-in for Wi-Fi, requests, and room service.</p>
  `;

  return shell({
    preheader: `${input.hotelName} booking confirmed for ${input.guestName} (${input.roomLabel}).`,
    brand: input.hotelName,
    kicker: "Booking confirmation",
    title: "Your stay is confirmed!",
    badgeText: "Confirmed",
    badgeTone: "ok",
    bodyHtml,
    footerNote: `Sent on behalf of ${input.hotelName} via QorMenu.`,
  });
}

export function receiptEmailTemplate(input: {
  brandName: string;
  kicker: string;
  title: string;
  billId?: string | null;
  statusText: string;
  isSettled: boolean;
  metaRows: { label: string; value: string }[];
  itemRows: { label: string; amount: string }[];
  totalsRows: { label: string; value: string }[];
  grandTotalLabel: string;
  grandTotalValue: string;
  footerNote?: string;
}) {
  const itemsHtml = input.itemRows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;">
        ${input.itemRows
          .map(
            (item, i) => `<tr>
              <td style="padding:10px 14px;font-size:13px;color:#334155;${i > 0 ? "border-top:1px solid #EEF2F7;" : ""}">${escapeMailHtml(item.label)}</td>
              <td align="right" style="padding:10px 14px;font-size:13px;font-weight:600;color:#111827;white-space:nowrap;${i > 0 ? "border-top:1px solid #EEF2F7;" : ""}">${escapeMailHtml(item.amount)}</td>
            </tr>`,
          )
          .join("")}
      </table>`
    : "";

  const totalsHtml = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 4px;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;">
    ${input.totalsRows
      .map(
        (r, i) => `<tr>
          <td style="padding:9px 14px;font-size:13px;color:#64748B;${i > 0 ? "border-top:1px solid #EEF2F7;" : ""}">${escapeMailHtml(r.label)}</td>
          <td align="right" style="padding:9px 14px;font-size:13px;font-weight:600;color:#111827;white-space:nowrap;${i > 0 ? "border-top:1px solid #EEF2F7;" : ""}">${escapeMailHtml(r.value)}</td>
        </tr>`,
      )
      .join("")}
    <tr>
      <td style="padding:13px 14px;background-color:#13162B;font-size:14px;font-weight:700;color:#E2E8F0;">${escapeMailHtml(input.grandTotalLabel)}</td>
      <td align="right" style="padding:13px 14px;background-color:#13162B;font-size:17px;font-weight:800;color:#FFFFFF;white-space:nowrap;">${escapeMailHtml(input.grandTotalValue)}</td>
    </tr>
  </table>`;

  const bodyHtml = `
    ${kvRows([
      ...(input.billId ? [{ label: "Bill ID", value: input.billId }] : []),
      ...input.metaRows,
    ])}
    ${itemsHtml}
    ${totalsHtml}
  `;

  return shell({
    preheader: `${input.brandName} receipt · ${input.grandTotalLabel} ${input.grandTotalValue}`,
    brand: input.brandName,
    kicker: input.kicker,
    title: input.title,
    badgeText: input.statusText,
    badgeTone: input.isSettled ? "ok" : "warn",
    bodyHtml,
    footerNote: input.footerNote || `Thank you for choosing ${input.brandName}. Sent via QorMenu.`,
  });
}

export function contactLeadEmailTemplate(input: {
  name: string;
  email: string;
  phone: string;
  venueLabel: string;
  placeName: string;
  message: string;
}) {
  const bodyHtml = `
    ${kvRows([
      { label: "Name", value: input.name },
      { label: "Email", value: input.email },
      { label: "Phone", value: input.phone || "Not given" },
      { label: "Place type", value: input.venueLabel },
      { label: "Place name", value: input.placeName || "Not given" },
    ])}
    <p style="margin:14px 0 6px;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#4F46E5;">Message</p>
    <div style="background-color:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;padding:14px;font-size:13px;line-height:1.6;color:#1E293B;white-space:pre-line;">${escapeMailHtml(input.message)}</div>
  `;

  return shell({
    preheader: `New ${input.venueLabel} inquiry from ${input.name}`,
    brand: "QorMenu",
    kicker: "New website inquiry",
    title: `Lead from ${input.name}`,
    badgeText: input.venueLabel,
    badgeTone: "brand",
    bodyHtml,
    ctaLabel: `Reply to ${input.name}`,
    ctaHref: `mailto:${input.email}`,
    footerNote: "Submitted via the QorMenu landing page contact form.",
  });
}
