import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { cancelKitchenTicket, getKitchenTicket, publicTicketView } from "@/lib/kitchen-orders";
import { restoreStock } from "@/lib/restaurant-inventory";
import { restoreRedeemed } from "@/lib/restaurant-loyalty";
import { splitLockError } from "@/lib/restaurant-split-ops";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseOwner,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireOwner(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseOwner(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; id?: string; action?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const id = body.id?.trim() || "";
  if (slug !== auth.session.slug || !getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  if (!id || body.action !== "cancel") {
    return NextResponse.json({ ok: false, error: "Couldn't update this order. Please try again." }, { status: 400 });
  }

  const current = getKitchenTicket(slug, id);
  if (!current || current.stayId || current.roomToken) {
    return NextResponse.json({ ok: false, error: "This order couldn't be found. Please refresh the page." }, { status: 404 });
  }
  if (current.kitchen === "served") {
    return NextResponse.json({ ok: false, error: "Served orders cannot be cancelled." }, { status: 400 });
  }
  if (current.paid || current.refunded) {
    return NextResponse.json({ ok: false, error: "Paid or refunded orders cannot be cancelled." }, { status: 400 });
  }
  if (splitLockError(slug, id)) {
    return NextResponse.json({ ok: false, error: "This bill is split. Pay or cancel the split shares." }, { status: 409 });
  }

  const updated = cancelKitchenTicket(slug, id);
  if (!updated || updated.cancelled !== true) {
    return NextResponse.json({ ok: false, error: "This order cannot be cancelled." }, { status: 400 });
  }
  if (!current.cancelled) {
    if (current.stockLines?.length) {
      restoreStock(slug, current.stockLines, { kind: "cancel", orderId: id, actor: auth.session.email });
    }
    if (current.loyaltyRedeemed) restoreRedeemed(slug, current.phone, current.name, current.loyaltyRedeemed);
  }
  return NextResponse.json({ ok: true, order: publicTicketView(updated) }, { headers: { "Cache-Control": "no-store" } });
}
