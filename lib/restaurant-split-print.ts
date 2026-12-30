import { formatRupee } from "@/lib/format-rupee";

type PrintShare = {
  label: string;
  amount: number;
  paid: boolean;
  paidMethod?: string | null;
  lineKeys: string[];
};

type PrintOrder = {
  id: string;
  lines: { name: string; qty: number; price: number }[];
  subtotal?: number;
  taxAmount?: number;
  discount?: number;
  total: number;
};

export function printSplitShare(
  restaurantName: string,
  tableLabel: string,
  splitTotal: number,
  share: PrintShare,
  orders: PrintOrder[],
  gstin = "",
) {
  const takeaway = !tableLabel || tableLabel.startsWith("Takeaway") || tableLabel.startsWith("Delivery");
  const lines = share.lineKeys
    .map((key) => printLine(key, orders))
    .filter(Boolean)
    .join("");
  const money = shareMoney(share.lineKeys, orders, share.amount, splitTotal);
  const html = `<!doctype html><html><head><title>${escapeHtml(share.label)} · ${escapeHtml(tableLabel)}</title>
    <style>body{font-family:sans-serif;padding:24px;color:#111} table{width:100%;border-collapse:collapse} td,th{padding:6px 0;text-align:left;border-bottom:1px solid #eee}</style>
    </head><body>
    <h1>${escapeHtml(restaurantName)}</h1>
    <p>${escapeHtml(tableLabel)} · Split bill${gstin ? ` · GSTIN ${escapeHtml(gstin)}` : ""}</p>
    <p>${escapeHtml(share.label)}${share.paid ? ` · Paid${share.paidMethod ? ` · ${escapeHtml(share.paidMethod)}` : ""}` : ""}</p>
    ${lines ? `<table><thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead><tbody>${lines}</tbody></table>` : "<p>Equal share of the bill.</p>"}
    ${money.discount ? `<p>Discount -${formatRupee(money.discount)}</p>` : ""}
    ${money.tax ? `<p>GST ${formatRupee(money.tax)}</p>` : ""}
    <p>${takeaway ? "Bill total" : "Table total"} ${formatRupee(splitTotal)}</p>
    <p><strong>${escapeHtml(share.label)} pays ${formatRupee(share.amount)}</strong></p>
    </body></html>`;
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  win.focus();
  win.print();
  window.setTimeout(() => frame.remove(), 1500);
}

function printLine(key: string, orders: PrintOrder[]) {
  const parsed = parseLineKey(key);
  const order = orders.find((entry) => entry.id === parsed.orderId);
  const line = order?.lines[parsed.index];
  if (!line) return "";
  const qty = parsed.unit == null ? line.qty : 1;
  return `<tr><td>${escapeHtml(line.name)}</td><td>${qty}</td><td>${formatRupee(line.price * qty)}</td></tr>`;
}

function shareMoney(lineKeys: string[], orders: PrintOrder[], shareAmount: number, splitTotal: number) {
  if (lineKeys.length === 0) {
    const discount = orders.reduce((sum, order) => sum + (order.discount || 0), 0);
    const tax = orders.reduce((sum, order) => sum + (order.taxAmount || 0), 0);
    const base = splitTotal > 0 ? splitTotal : orders.reduce((sum, order) => sum + order.total, 0);
    if (base <= 0) return { discount: 0, tax: 0 };
    return {
      discount: Math.round((discount * shareAmount) / base),
      tax: Math.round((tax * shareAmount) / base),
    };
  }
  let discount = 0;
  let tax = 0;
  for (const order of orders) {
    const subtotal = order.subtotal ?? order.lines.reduce((sum, line) => sum + line.price * line.qty, 0);
    if (subtotal <= 0) continue;
    const assigned = lineKeys.reduce((sum, key) => {
      const parsed = parseLineKey(key);
      if (parsed.orderId !== order.id) return sum;
      const line = order.lines[parsed.index];
      if (!line) return sum;
      return sum + line.price * (parsed.unit == null ? line.qty : 1);
    }, 0);
    if (assigned <= 0) continue;
    discount += Math.round(((order.discount || 0) * assigned) / subtotal);
    tax += Math.round(((order.taxAmount || 0) * assigned) / subtotal);
  }
  return { discount, tax };
}

export function parseLineKey(key: string) {
  const [orderId, indexText, unitText] = key.split("#");
  return {
    orderId: orderId || "",
    index: Number(indexText),
    unit: unitText == null || unitText === "" ? null : Number(unitText),
  };
}

export function shareItemLabels(
  lineKeys: string[],
  orders: { id: string; lines: { name: string; qty: number }[] }[],
) {
  const counts = new Map<string, number>();
  for (const key of lineKeys) {
    const parsed = parseLineKey(key);
    const line = orders.find((entry) => entry.id === parsed.orderId)?.lines[parsed.index];
    if (!line) continue;
    const qty = parsed.unit == null ? line.qty : 1;
    counts.set(line.name, (counts.get(line.name) || 0) + qty);
  }
  return [...counts.entries()].map(([name, qty]) => (qty > 1 ? `${qty} × ${name}` : name));
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
