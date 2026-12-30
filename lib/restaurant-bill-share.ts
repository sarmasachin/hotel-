import { formatRupee } from "@/lib/format-rupee";

export type ShareBillOrder = {
  id: string;
  tableLabel: string;
  address?: string;
  name: string;
  phone: string;
  lines: { name: string; qty: number; price: number }[];
  subtotal?: number;
  taxAmount?: number;
  discount?: number;
  total: number;
  billId?: string | null;
};

export function restaurantBillText(restaurantName: string, gstin: string, orders: ShareBillOrder[]) {
  const lines = orders.flatMap((order) => order.lines.map((line) => `${line.qty} x ${line.name} ${formatRupee(line.price * line.qty)}`));
  const subtotal = orders.reduce((sum, order) => sum + (order.subtotal ?? order.total), 0);
  const discount = orders.reduce((sum, order) => sum + (order.discount || 0), 0);
  const tax = orders.reduce((sum, order) => sum + (order.taxAmount || 0), 0);
  const total = orders.reduce((sum, order) => sum + order.total, 0);
  const table = orders[0]?.tableLabel || "Table";
  return [
    restaurantName,
    `${table}${gstin ? ` · GSTIN ${gstin}` : ""}`,
    orders[0]?.address ? `Deliver to ${orders[0].address}` : "",
    orders.map((order) => `#${order.id}`).join(", "),
    ...lines,
    `Items ${formatRupee(subtotal)}`,
    discount ? `Discount -${formatRupee(discount)}` : "",
    tax ? `GST ${formatRupee(tax)}` : "",
    `Total ${formatRupee(total)}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function restaurantBillShareNote(
  shares: { label: string; amount: number; paid: boolean; paidMethod?: string | null }[],
  collected: number,
  remaining: number,
) {
  if (shares.length === 0) return "";
  return [
    ...shares.map((share) => `${share.label} ${formatRupee(share.amount)}${share.paid ? ` paid${share.paidMethod ? ` ${share.paidMethod}` : ""}` : ""}`),
    collected ? `Paid shares -${formatRupee(collected)}` : "",
    `To pay ${formatRupee(remaining)}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function whatsappBillHref(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

export function tableShareOrders(
  ticketPaid: boolean,
  table: string | null | undefined,
  fallback: ShareBillOrder,
  bill: { tableLabel?: string; orders?: ShareBillOrder[] } | null,
) {
  if (ticketPaid || !table || !bill?.orders?.length) return [fallback];
  const tableLabel = bill.tableLabel || fallback.tableLabel;
  return bill.orders.map((order) => ({ ...order, tableLabel }));
}

export function tableShareAmounts(
  ticketPaid: boolean,
  table: string | null | undefined,
  orderTotal: number,
  bill: {
    orders?: unknown[];
    collected?: number;
    remaining?: number;
    orderCollected?: number;
    orderRemaining?: number;
  } | null,
) {
  const multi = !ticketPaid && Boolean(table) && (bill?.orders?.length || 0) > 1;
  if (multi) {
    return {
      collected: bill?.collected ?? 0,
      remaining: bill?.remaining ?? orderTotal,
    };
  }
  const remaining = bill?.orderRemaining ?? orderTotal;
  return {
    collected: bill?.orderCollected ?? Math.max(0, orderTotal - remaining),
    remaining,
  };
}
