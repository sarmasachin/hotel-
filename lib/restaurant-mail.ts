import { receiptEmailTemplate } from "@/lib/email-templates";
import { buildRestaurantBillPdf } from "@/lib/hotel-bill-pdf";
import { sendUnifiedMail } from "@/lib/mail-transport";

function parseBillLines(text: string) {
  const raw = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const items: { label: string; amount: string }[] = [];
  const totals: { label: string; value: string }[] = [];
  const meta: { label: string; value: string }[] = [];
  let grandTotal = "";
  let toPay = "";

  for (const line of raw) {
    const gstinMatch = /GSTIN\s+([0-9A-Z]{8,20})/i.exec(line);
    if (gstinMatch) {
      meta.push({ label: "GSTIN", value: gstinMatch[1].toUpperCase() });
      continue;
    }
    if (/^#/.test(line)) {
      meta.push({ label: "Order(s)", value: line });
      continue;
    }
    const deliverMatch = /^Deliver to\s+(.+)$/i.exec(line);
    if (deliverMatch) {
      meta.push({ label: "Deliver to", value: deliverMatch[1].trim() });
      continue;
    }
    const totalMatch = /^Total\s+(₹\s*[\d,]+)$/i.exec(line);
    if (totalMatch) {
      grandTotal = totalMatch[1].replace(/\s+/g, "");
      continue;
    }
    const toPayMatch = /^To pay\s+(₹\s*[\d,]+)$/i.exec(line);
    if (toPayMatch) {
      toPay = toPayMatch[1].replace(/\s+/g, "");
      totals.push({ label: "Balance to pay", value: toPay });
      continue;
    }
    const sumMatch = /^(Items|GST|Discount|Paid shares)\s+(-?₹\s*[\d,]+)$/i.exec(line);
    if (sumMatch) {
      totals.push({ label: sumMatch[1], value: sumMatch[2].replace(/\s+/g, "") });
      continue;
    }
    const amtMatch = /^(.+?)\s+(-?₹\s*[\d,]+.*)$/.exec(line);
    if (amtMatch) {
      items.push({ label: amtMatch[1].trim(), amount: amtMatch[2].replace(/\s+/g, "") });
    }
  }

  return {
    items,
    totals,
    meta,
    grandTotal: grandTotal || "See details",
    isSettled: !toPay || toPay === "₹0",
  };
}

export async function sendRestaurantBillEmail(input: {
  to: string;
  restaurantName: string;
  tableLabel: string;
  billId?: string | null;
  text: string;
}) {
  const subject = input.billId
    ? `${input.restaurantName} · Bill ${input.billId} · ${input.tableLabel}`
    : `${input.restaurantName} · Bill · ${input.tableLabel}`;
  const parsed = parseBillLines(input.text);
  const html = receiptEmailTemplate({
    brandName: input.restaurantName,
    kicker: "Dining receipt",
    title: `Bill for ${input.tableLabel}`,
    billId: input.billId,
    statusText: parsed.isSettled ? "Paid" : "Balance pending",
    isSettled: parsed.isSettled,
    metaRows: [{ label: "Table", value: input.tableLabel }, ...parsed.meta],
    itemRows: parsed.items,
    totalsRows: parsed.totals,
    grandTotalLabel: "Grand total",
    grandTotalValue: parsed.grandTotal,
    footerNote: `Thank you for dining at ${input.restaurantName}! Sent via QorMenu.`,
  });

  const pdf = buildRestaurantBillPdf({
    restaurantName: input.restaurantName,
    tableLabel: input.tableLabel,
    billId: input.billId,
    text: input.text,
  });

  const sent = await sendUnifiedMail({
    fromName: input.restaurantName,
    to: input.to,
    subject,
    text: input.text,
    html,
    attachments: [{ filename: pdf.filename, content: pdf.content, contentType: "application/pdf" }],
  });
  if (!sent.sent) {
    return { sent: false as const, reason: "missing_gmail_env" as const };
  }
  return { sent: true as const };
}
