import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import {
  addKitchenTicket,
  createOrderId,
  getKitchenTicket,
  publicTicketView,
  updateKitchenClaim,
  type KitchenTicket,
} from "@/lib/kitchen-orders";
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
    return NextResponse.json({ ok: false, error: "Missing order." }, { status: 400 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
  }
  const ticket = getKitchenTicket(slug, id);
  if (!ticket) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, order: publicTicketView(ticket) });
}

export async function POST(request: Request) {
  let body: {
    slug?: string;
    table?: string | null;
    tableLabel?: string;
    pay?: "later" | "now";
    name?: string;
    phone?: string;
    email?: string;
    note?: string;
    lines?: { id?: string; name?: string; qty?: number; price?: number }[];
    total?: number;
    id?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const slug = body.slug?.trim() || "";
  const restaurant = getDemoRestaurant(slug, body.table?.trim() || undefined);
  if (!restaurant) {
    return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
  }
  if (!restaurant.open) {
    return NextResponse.json(
      { ok: false, error: "Restaurant is closed. New orders are paused." },
      { status: 403 },
    );
  }

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`place-order:${ip}:${slug}`, 30, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const name = body.name?.trim() || "";
  const phone = (body.phone || "").replace(/\s/g, "");
  const email = body.email?.trim() || "";
  const note = (body.note || "").trim().slice(0, 120);
  const pay = body.pay === "now" ? "now" : body.pay === "later" ? "later" : null;
  const rawLines = Array.isArray(body.lines)
    ? body.lines
        .map((line) => ({
          id: String(line.id || "").trim(),
          qty: Number(line.qty),
        }))
        .filter((line) => line.id && Number.isInteger(line.qty) && line.qty > 0 && line.qty <= 20)
    : [];

  if (name.length < 2) {
    return NextResponse.json({ ok: false, error: "Enter the name for this table." }, { status: 400 });
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return NextResponse.json({ ok: false, error: "Enter a 10-digit mobile number." }, { status: 400 });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Enter a valid email, or leave it blank." }, { status: 400 });
  }
  if (!pay) {
    return NextResponse.json({ ok: false, error: "Choose Pay Later or Pay Now." }, { status: 400 });
  }
  if (rawLines.length === 0) {
    return NextResponse.json({ ok: false, error: "Add something from the menu first." }, { status: 400 });
  }

  const menuById = new Map(restaurant.items.map((item) => [item.id, item]));
  const lines: { id: string; name: string; qty: number; price: number }[] = [];
  for (const line of rawLines) {
    const menuItem = menuById.get(line.id);
    if (!menuItem) {
      return NextResponse.json({ ok: false, error: "Menu item not found." }, { status: 400 });
    }
    if (menuItem.soldOut) {
      return NextResponse.json(
        { ok: false, error: `${menuItem.name} is sold out.` },
        { status: 400 },
      );
    }
    lines.push({
      id: menuItem.id,
      name: menuItem.name,
      qty: line.qty,
      price: menuItem.price,
    });
  }

  const total = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const now = Date.now();
  const id = body.id?.trim() || createOrderId(slug);
  const ticket: KitchenTicket = {
    id,
    slug,
    table: restaurant.table,
    tableLabel: body.tableLabel?.trim() || restaurant.tableLabel,
    pay,
    claim: false,
    paid: false,
    paidAt: null,
    paidBy: null,
    name,
    phone,
    email,
    note,
    lines,
    total,
    placedAt: now,
    kitchen: "received",
    updatedAt: now,
  };

  addKitchenTicket(ticket);
  return NextResponse.json({ ok: true, order: publicTicketView(ticket) });
}

/** Guest can claim UPI payment; staff still confirm. Does not mark paid. */
export async function PATCH(request: Request) {
  let body: { slug?: string; id?: string; claim?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const slug = body.slug?.trim() || "";
  const id = body.id?.trim() || "";
  if (!slug || !id) {
    return NextResponse.json({ ok: false, error: "Missing order." }, { status: 400 });
  }
  if (body.claim !== true) {
    return NextResponse.json({ ok: false, error: "Invalid update." }, { status: 400 });
  }

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`claim-order:${ip}:${slug}`, 30, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const updated = updateKitchenClaim(slug, id, true);
  if (!updated) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, order: publicTicketView(updated) });
}
