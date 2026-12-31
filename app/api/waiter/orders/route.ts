import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { addKitchenTicket, publicTicketView } from "@/lib/kitchen-orders";
import { findOwnerTable } from "@/lib/owner-tables";
import { placeRestaurantOrder } from "@/lib/restaurant-place";
import { recordRestaurantAudit } from "@/lib/restaurant-ops";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseWaiter,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireWaiter(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseWaiter(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireWaiter(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Waiter access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: {
    slug?: string;
    table?: string;
    name?: string;
    phone?: string;
    note?: string;
    lines?: { id?: string; qty?: number; modifiers?: string[] }[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const table = body.table?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }
  if (!table || !findOwnerTable(slug, table)) {
    return NextResponse.json({ ok: false, error: "Choose an active table." }, { status: 400 });
  }

  const placed = placeRestaurantOrder({
    slug,
    table,
    takeaway: false,
    pay: "later",
    name: body.name,
    phone: body.phone,
    note: body.note,
    lines: body.lines,
    staffOrder: true,
  });
  if (!placed.ok) {
    return NextResponse.json({ ok: false, error: placed.error }, { status: placed.status });
  }

  addKitchenTicket(placed.ticket);
  recordRestaurantAudit(slug, auth.session.email, "waiter_order", `${placed.ticket.id} · Table ${table}`);
  return NextResponse.json(
    { ok: true, order: publicTicketView(placed.ticket) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
