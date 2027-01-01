import { formatHotelRupee } from "@/lib/demo-hotel";
import { printHotelHtml } from "@/lib/hotel-print";
import { buildWhatsAppUrl } from "@/lib/hotel-whatsapp";
import { orderSourceOf, type ServiceOrder } from "@/components/hotel/HotelOwnerOrderCard";

export type OrderPayFilter = "all" | "room_charge" | "unpaid" | "claim" | "paid";
export type OrderSort = "oldest" | "newest" | "amount_desc";
export type OrderViewMode = "list" | "board";

export type OrderSla = {
  label: string;
  cls: "is-fresh" | "is-warn" | "is-late";
};

export function orderSlaInfo(placedAt: number, kitchen: ServiceOrder["kitchen"], now: number): OrderSla | null {
  if (kitchen === "served") return null;
  const mins = Math.max(0, Math.floor((now - placedAt) / 60000));
  if (mins >= 20) return { label: `${mins}m · Delayed`, cls: "is-late" };
  if (mins >= 10) return { label: `${mins}m prep`, cls: "is-warn" };
  return { label: mins === 0 ? "Just now" : `${mins}m ago`, cls: "is-fresh" };
}

export function matchesOrderPayFilter(order: ServiceOrder, payFilter: OrderPayFilter) {
  if (payFilter === "all") return true;
  const isRoom = orderSourceOf(order) === "room";
  if (payFilter === "room_charge") return isRoom;
  if (payFilter === "paid") return !isRoom && Boolean(order.paid);
  if (payFilter === "claim") return !isRoom && !order.paid && Boolean(order.claim);
  return !isRoom && !order.paid && !order.cancelled;
}

export function sortOrders(list: ServiceOrder[], sort: OrderSort) {
  const copy = [...list];
  copy.sort((a, b) => {
    if (sort === "newest") return b.placedAt - a.placedAt;
    if (sort === "amount_desc") return (b.total || 0) - (a.total || 0);
    return a.placedAt - b.placedAt;
  });
  return copy;
}

export function orderWhatsAppUrl(hotelName: string, order: ServiceOrder) {
  const statusLine =
    order.kitchen === "ready"
      ? "is READY for pickup / delivery"
      : order.kitchen === "preparing"
        ? "is currently being prepared in our kitchen"
        : order.kitchen === "served"
          ? "has been served/completed. Thank you!"
          : "has been received by our kitchen";
  const items = order.lines.map((l) => `• ${l.qty} × ${l.name}`).join("\n");
  const msg = [
    `Hello ${order.name || "Guest"},`,
    `Your order *#${order.id}* at *${hotelName}* ${statusLine}.`,
    items,
    `Total: ${formatHotelRupee(order.total)}`,
  ].join("\n");
  return buildWhatsAppUrl(order.phone || "", msg);
}

function esc(v: string) {
  return String(v || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function printOrderKot(hotelName: string, order: ServiceOrder) {
  const stamp = new Date(order.placedAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const source = orderSourceOf(order).toUpperCase();
  const rows = order.lines
    .map((l) => `<tr><td class="qty">${l.qty}×</td><td class="name">${esc(l.name)}</td></tr>`)
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>KOT #${esc(order.id)}</title><style>body{font-family:ui-monospace,Consolas,monospace;margin:0;padding:16px;width:280px;color:#0f172a}.head{text-align:center;border-bottom:2px dashed #334155;padding-bottom:8px;margin-bottom:8px}.brand{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.kot{font-size:20px;font-weight:900;margin:4px 0}.meta{font-size:11px;line-height:1.5;border-bottom:1px dashed #64748b;padding-bottom:8px;margin-bottom:8px}table{width:100%;border-collapse:collapse}td{padding:5px 0;vertical-align:top;font-size:13px;font-weight:700;border-bottom:1px dotted #cbd5e1}.qty{width:38px;font-size:14px}.note{margin-top:10px;border:1px solid #0f172a;padding:6px 8px;font-size:12px;font-weight:700}.foot{margin-top:12px;text-align:center;font-size:10px;color:#64748b}</style></head><body><div class="head"><div class="brand">${esc(hotelName)}</div><div class="kot">KOT #${esc(order.id)}</div><div>${esc(source)}</div></div><div class="meta"><div><b>${esc(order.tableLabel)}</b> · ${esc(order.name || "Guest")}</div><div>Time: ${esc(stamp)}</div></div><table><tbody>${rows}</tbody></table>${order.note ? `<div class="note">NOTE: ${esc(order.note)}</div>` : ""}<div class="foot">Kitchen Copy · No Prices</div></body></html>`;
  return printHotelHtml(html);
}

function csvCell(v: string | number) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportOrdersCsv(orders: ServiceOrder[], hotelName: string) {
  const header = ["Order ID", "Placed At", "Source", "Room / Table", "Guest", "Phone", "Items", "Total (INR)", "Kitchen Status", "Payment", "Note"];
  const rows = orders.map((o) => {
    const isRoom = orderSourceOf(o) === "room";
    const pay = isRoom ? "Room charge" : o.paid ? `Paid (${(o.paidMethod || "paid").toUpperCase()})` : o.claim ? "UPI claimed" : "Pending";
    const when = new Date(o.placedAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
    return [
      o.id,
      when,
      orderSourceOf(o),
      o.tableLabel,
      o.name,
      o.phone || "",
      o.lines.map((l) => `${l.qty}x ${l.name}`).join(" | "),
      o.total,
      o.kitchen,
      pay,
      o.note || "",
    ];
  });
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const clean = (hotelName || "hotel").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  a.href = url;
  a.download = `${clean || "hotel"}-orders.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
