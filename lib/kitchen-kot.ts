export type KitchenKotOrder = {
  id: string;
  tableLabel: string;
  name: string;
  note: string;
  placedAt: number;
  channel?: string;
  address?: string;
  lines: { name: string; qty: number }[];
};

export function printKitchenKot(restaurantName: string, order: KitchenKotOrder) {
  const placed = formatKotTime(order.placedAt);
  const delivery = order.channel === "delivery" || order.tableLabel === "Delivery";
  const takeaway = !delivery && (order.channel === "takeaway" || order.tableLabel === "Takeaway");
  const placeLine = delivery ? "Delivery" : takeaway ? "Takeaway" : `${order.tableLabel} · Dine-in`;
  const rows = order.lines
    .map(
      (line) =>
        `<tr><td class="qty">${escapeHtml(String(line.qty))}</td><td>${escapeHtml(line.name)}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><head><title>KOT ${escapeHtml(order.id)}</title>
    <style>
      body{font-family:ui-monospace,Consolas,monospace;padding:16px;color:#111;max-width:320px}
      h1{font-size:18px;margin:0 0 8px}
      p{margin:4px 0;font-size:13px}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      td{padding:6px 0;border-bottom:1px dashed #ccc;vertical-align:top;font-size:14px}
      .qty{width:36px;font-weight:700}
      .note{margin-top:12px;font-weight:700}
    </style>
    </head><body>
    <h1>${escapeHtml(restaurantName)}</h1>
    <p><strong>KOT</strong> · #${escapeHtml(order.id)}</p>
    <p>${escapeHtml(placeLine)}</p>
    ${delivery && order.address ? `<p>${escapeHtml(order.address)}</p>` : ""}
    <p>${escapeHtml(order.name || "Guest")} · ${escapeHtml(placed)}</p>
    <table><tbody>${rows}</tbody></table>
    ${order.note ? `<p class="note">Note: ${escapeHtml(order.note)}</p>` : ""}
    </body></html>`;
  return printKotHtml(html);
}

function printKotHtml(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("title", "Print KOT");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const target = frame.contentWindow;
  if (!target) {
    frame.remove();
    return false;
  }
  try {
    target.document.open();
    target.document.write(html);
    target.document.close();
    target.focus();
    window.setTimeout(() => {
      try {
        target.print();
      } catch {
        /* print dialog can be opened again from the frame */
      }
    }, 300);
  } catch {
    frame.remove();
    return false;
  }
  const cleanup = () => frame.remove();
  target.addEventListener("afterprint", cleanup, { once: true });
  window.setTimeout(cleanup, 60_000);
  return true;
}

function formatKotTime(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
