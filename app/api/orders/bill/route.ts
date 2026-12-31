import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { getKitchenTicket, publicTicketView } from "@/lib/kitchen-orders";
import { tableBillTickets } from "@/lib/restaurant-bill-ops";
import { collectedOpenSplitAmount, guestBillSplits, publicSplitView } from "@/lib/restaurant-split";
import { mergedTableLabel } from "@/lib/restaurant-merge";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug")?.trim() || "";
  const id = url.searchParams.get("id")?.trim() || "";
  const table = url.searchParams.get("table")?.trim() || "";
  if (!slug || !id) {
    return NextResponse.json({ ok: false, error: "Please select a bill and try again." }, { status: 400 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }
  const ticket = getKitchenTicket(slug, id);
  const offPremise =
    ticket?.channel === "takeaway" ||
    ticket?.channel === "delivery" ||
    (!ticket?.table && (ticket?.tableLabel === "Takeaway" || ticket?.tableLabel === "Delivery"));
  if (!ticket || ticket.stayId || (table ? ticket.table !== table : !offPremise)) {
    return NextResponse.json({ ok: false, error: "This bill couldn't be found. Please refresh the page." }, { status: 404 });
  }
  const open = table ? tableBillTickets(slug, table) : [];
  const orders = (open.length > 0 ? open : [ticket]).map(publicTicketView);
  const unpaid = orders.filter((order) => !order.paid && !order.cancelled && !order.refunded);
  const unpaidIds = unpaid.map((order) => order.id);
  const billIds = orders.map((order) => order.id);
  const splits = guestBillSplits(slug, unpaidIds.length > 0 ? unpaidIds : billIds);
  const collected = unpaidIds.length > 0
    ? collectedOpenSplitAmount(slug, unpaidIds)
    : splits.reduce((sum, split) => sum + split.shares.filter((share) => share.paid).reduce((part, share) => part + share.amount, 0), 0);
  const shown = unpaid.length > 0 ? unpaid : orders.filter((order) => !order.cancelled && !order.refunded);
  const total = unpaid.reduce((sum, order) => sum + order.total, 0);
  const orderCollected = ticket.paid ? 0 : collectedOpenSplitAmount(slug, [ticket.id]);
  return NextResponse.json(
    {
      ok: true,
      billId: ticket.billId || ticket.id,
      tableLabel: table ? mergedTableLabel(slug, table) : ticket.tableLabel,
      orders,
      subtotal: shown.reduce((sum, order) => sum + order.subtotal, 0),
      taxAmount: shown.reduce((sum, order) => sum + order.taxAmount, 0),
      discount: shown.reduce((sum, order) => sum + order.discount, 0),
      total: shown.reduce((sum, order) => sum + order.total, 0),
      collected,
      remaining: Math.max(0, total - collected),
      orderCollected: ticket.paid ? ticket.total : orderCollected,
      orderRemaining: ticket.paid ? 0 : Math.max(0, ticket.total - orderCollected),
      split: splits[0] ? publicSplitView(splits[0]) : null,
      splits: splits.map(publicSplitView),
      paid: unpaid.length === 0,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
