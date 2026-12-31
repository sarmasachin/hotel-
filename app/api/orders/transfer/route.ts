import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { getKitchenTicket, publicTicketView } from "@/lib/kitchen-orders";
import { guestCanMoveOrder, transferKitchenTicket } from "@/lib/restaurant-transfer";
import { recordRestaurantAudit } from "@/lib/restaurant-ops";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseReception,
} from "@/lib/staff-auth";
import { assertSameOrigin, readCsrfHeader, sameOriginFailedJson, staffClientMeta } from "@/lib/staff-guard";

export async function POST(request: Request) {
  let body: { slug?: string; id?: string; table?: string; phone?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = body.slug?.trim().toLowerCase() || "";
  const id = body.id?.trim() || "";
  const table = body.table?.trim() || "";
  if (!slug || !id || !table) {
    return NextResponse.json({ ok: false, error: "Please select an order and table and try again." }, { status: 400 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  const csrf = readCsrfHeader(request);
  const staff = Boolean(session && session.slug === slug && staffCanUseReception(session) && csrf);

  if (staff && session) {
    if (!assertSameOrigin(request)) return sameOriginFailedJson();
    if (!assertStaffCsrf(session, csrf)) {
      return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
    }
  } else {
    const ip = clientKeyFromRequest(request);
    const limited = checkRateLimit(`transfer-order:${ip}:${slug}`, 12, 10 * 60 * 1000);
    if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);
    const ticket = getKitchenTicket(slug, id);
    if (!ticket || !guestCanMoveOrder(ticket, body.phone || "")) {
      return NextResponse.json({ ok: false, error: "This order cannot be moved." }, { status: 403 });
    }
  }

  const moved = transferKitchenTicket(slug, id, table);
  if (!moved.ok) return NextResponse.json({ ok: false, error: moved.error }, { status: 400 });
  if (staff && session) {
    recordRestaurantAudit(slug, session.email, "transfer", `${id} · ${moved.order.tableLabel}`);
  }
  return NextResponse.json({ ok: true, order: publicTicketView(moved.order) }, { headers: { "Cache-Control": "no-store" } });
}
