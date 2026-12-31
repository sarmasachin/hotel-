import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import {
  addKitchenTicket,
  getKitchenTicket,
  publicTicketView,
  updateKitchenClaim,
} from "@/lib/kitchen-orders";
import { placeRestaurantOrder } from "@/lib/restaurant-place";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitedJson,
} from "@/lib/hotel-rate-limit";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug")?.trim() || "";
  const id = url.searchParams.get("id")?.trim() || "";
  if (!slug || !id) {
    return NextResponse.json({ ok: false, error: "Please select an order and try again." }, { status: 400 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }
  const ticket = getKitchenTicket(slug, id);
  if (!ticket) {
    return NextResponse.json({ ok: false, error: "This order couldn't be found. Please refresh the page." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, order: publicTicketView(ticket) });
}

export async function POST(request: Request) {
  let body: {
    slug?: string;
    table?: string | null;
    takeaway?: boolean;
    delivery?: boolean;
    address?: string;
    pay?: "later" | "now";
    name?: string;
    phone?: string;
    email?: string;
    note?: string;
    lines?: { id?: string; name?: string; qty?: number; price?: number; modifiers?: string[] }[];
    total?: number;
    id?: string;
    couponCode?: string;
    redeemPoints?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = body.slug?.trim() || "";
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`place-order:${ip}:${slug}`, 30, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const placed = placeRestaurantOrder({
    slug,
    table: body.table,
    takeaway: body.takeaway === true,
    delivery: body.delivery === true,
    address: body.address,
    pay: body.pay,
    name: body.name,
    phone: body.phone,
    email: body.email,
    note: body.note,
    lines: body.lines,
    id: body.id,
    couponCode: body.couponCode,
    redeemPoints: body.redeemPoints,
  });
  if (!placed.ok) {
    return NextResponse.json({ ok: false, error: placed.error }, { status: placed.status });
  }

  addKitchenTicket(placed.ticket);
  return NextResponse.json({ ok: true, order: publicTicketView(placed.ticket) });
}

/** Guest can claim UPI payment; staff still confirm. Does not mark paid. */
export async function PATCH(request: Request) {
  let body: { slug?: string; id?: string; claim?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = body.slug?.trim() || "";
  const id = body.id?.trim() || "";
  if (!slug || !id) {
    return NextResponse.json({ ok: false, error: "Please select an order and try again." }, { status: 400 });
  }
  if (body.claim !== true) {
    return NextResponse.json({ ok: false, error: "Please check your changes and try again." }, { status: 400 });
  }

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`claim-order:${ip}:${slug}`, 30, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const updated = updateKitchenClaim(slug, id, true);
  if (!updated) {
    return NextResponse.json({ ok: false, error: "This order couldn't be found. Please refresh the page." }, { status: 404 });
  }
  if (updated.cancelled) {
    return NextResponse.json(
      { ok: false, error: "This order was cancelled.", order: publicTicketView(updated) },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true, order: publicTicketView(updated) });
}
