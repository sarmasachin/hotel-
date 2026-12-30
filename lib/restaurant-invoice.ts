import { formatRupee } from "@/lib/format-rupee";

type InvoiceOrder = {
  id: string;
  tableLabel: string;
  address?: string;
  name: string;
  phone: string;
  lines: { name: string; qty: number; price: number }[];
  subtotal?: number;
  taxPercent?: number;
  taxAmount?: number;
  discount?: number;
  total: number;
};

export function printRestaurantBill(restaurantName: string, gstin: string, orders: InvoiceOrder[]) {
  const rows = orders
    .flatMap((order) =>
      order.lines.map(
        (line) => `<tr><td>${escapeHtml(line.name)}</td><td>${line.qty}</td><td>${formatRupee(line.price * line.qty)}</td></tr>`,
      ),
    )
    .join("");
  const subtotal = orders.reduce((sum, order) => sum + (order.subtotal ?? order.total), 0);
  const discount = orders.reduce((sum, order) => sum + (order.discount || 0), 0);
  const tax = orders.reduce((sum, order) => sum + (order.taxAmount || 0), 0);
  const total = orders.reduce((sum, order) => sum + order.total, 0);
  const table = orders[0]?.tableLabel || "Table";
  const html = `<!doctype html><html><head><title>Bill ${escapeHtml(table)}</title>
    <style>body{font-family:sans-serif;padding:24px;color:#111} table{width:100%;border-collapse:collapse} td,th{padding:6px 0;text-align:left;border-bottom:1px solid #eee} .right{text-align:right}</style>
    </head><body>
    <h1>${escapeHtml(restaurantName)}</h1>
    <p>${escapeHtml(table)}${gstin ? ` · GSTIN ${escapeHtml(gstin)}` : ""}</p>
    ${orders[0]?.address ? `<p>Deliver to ${escapeHtml(orders[0].address)}</p>` : ""}
    <p>${orders.map((order) => `#${escapeHtml(order.id)}`).join(", ")}</p>
    <table><thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
    <p>Items ${formatRupee(subtotal)}</p>
    ${discount ? `<p>Discount -${formatRupee(discount)}</p>` : ""}
    ${tax ? `<p>GST ${formatRupee(tax)}</p>` : ""}
    <p><strong>Total ${formatRupee(total)}</strong></p>
    <script>window.onload=function(){window.print()}</script>
    </body></html>`;
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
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

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
