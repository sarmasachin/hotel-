import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { getKitchenTicket } from "@/lib/kitchen-orders";
import { tableBillTickets } from "@/lib/restaurant-bill-ops";
import { restaurantBillShareNote, restaurantBillText } from "@/lib/restaurant-bill-share";
import { collectedOpenSplitAmount, guestBillSplits } from "@/lib/restaurant-split";
import { mergedTableLabel } from "@/lib/restaurant-merge";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import { sendRestaurantBillEmail } from "@/lib/restaurant-mail";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseFrontDesk,
  staffCanUseReception,
} from "@/lib/staff-auth";
import { assertSameOrigin, readCsrfHeader, sameOriginFailedJson, staffClientMeta } from "@/lib/staff-guard";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) {
    return NextResponse.json({ ok: false, error: "Only owner or reception can send bills." }, { status: 401 });
  }
  const csrf = readCsrfHeader(request);
  if (!assertStaffCsrf(session, csrf)) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; id?: string; email?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = body.slug?.trim().toLowerCase() || "";
  const id = body.id?.trim() || "";
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant || !id) {
    return NextResponse.json({ ok: false, error: "Please select a bill and try again." }, { status: 400 });
  }
  const canSendRestaurant = session.slug === slug && staffCanUseReception(session);
  const canSendHotel = staffCanUseHotelSlug(session, slug) && staffCanUseFrontDesk(session);
  if (!canSendRestaurant && !canSendHotel) {
    return NextResponse.json({ ok: false, error: "Only owner or reception can send bills." }, { status: 403 });
  }
  const ticket = getKitchenTicket(slug, id);
  if (!ticket || ticket.stayId || ticket.roomToken) {
    return NextResponse.json({ ok: false, error: "This bill couldn't be found. Please refresh the page." }, { status: 404 });
  }

  const email = (body.email || ticket.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Enter a valid email for the bill." }, { status: 400 });
  }

  const orders = ticket.paid || !ticket.table ? [ticket] : tableBillTickets(slug, ticket.table);
  const billOrders = (orders.length > 0 ? orders : [ticket]).map((order) => ({
    id: order.id,
    tableLabel: ticket.table ? mergedTableLabel(slug, ticket.table) : order.tableLabel,
    address: order.address,
    name: order.name,
    phone: order.phone,
    lines: order.lines,
    subtotal: order.subtotal,
    taxAmount: order.taxAmount,
    discount: order.discount,
    total: order.total,
    billId: order.billId,
  }));
  const unpaidIds = billOrders.filter((order) => {
    const row = orders.find((entry) => entry.id === order.id);
    return row && !row.paid && !row.cancelled && !row.refunded;
  }).map((order) => order.id);
  const billIds = billOrders.map((order) => order.id);
  const splits = guestBillSplits(slug, unpaidIds.length > 0 ? unpaidIds : billIds);
  const singleOrder = billOrders.length === 1;
  const collected = singleOrder
    ? ticket.paid
      ? ticket.total
      : collectedOpenSplitAmount(slug, [ticket.id])
    : unpaidIds.length > 0
      ? collectedOpenSplitAmount(slug, unpaidIds)
      : splits.reduce((sum, split) => sum + split.shares.filter((share) => share.paid).reduce((part, share) => part + share.amount, 0), 0);
  const remaining = Math.max(
    0,
    (singleOrder
      ? ticket.paid || ticket.cancelled || ticket.refunded
        ? 0
        : ticket.total
      : billOrders.reduce((sum, order) => {
          const row = orders.find((entry) => entry.id === order.id);
          return row && !row.paid && !row.cancelled && !row.refunded ? sum + order.total : sum;
        }, 0)) - collected,
  );
  const shareNote = restaurantBillShareNote(
    splits.flatMap((split) => split.shares.map((share) => ({ label: `${split.tableLabel} ${share.label}`, amount: share.amount, paid: share.paid, paidMethod: share.paidMethod }))),
    collected,
    remaining,
  );
  const text = [restaurantBillText(restaurant.name, restaurant.gstin, billOrders), shareNote].filter(Boolean).join("\n");
  const sent = await sendRestaurantBillEmail({
    to: email,
    restaurantName: restaurant.name,
    tableLabel: ticket.table ? mergedTableLabel(slug, ticket.table) : ticket.tableLabel,
    billId: ticket.billId,
    text,
  });
  if (!sent.sent) {
    return NextResponse.json({ ok: false, error: "Email service is temporarily unavailable. Please contact support or reception." }, { status: 503 });
  }
  if (canSendHotel) {
    recordHotelAudit({
      slug,
      actorEmail: session.email,
      actorRole: session.role,
      action: "restaurant.bill_sent",
      summary: `Sent bill ${ticket.id} (${ticket.tableLabel}) to ${email}`,
      meta: { orderId: ticket.id, email },
    });
  }
  return NextResponse.json({ ok: true, email });
}
