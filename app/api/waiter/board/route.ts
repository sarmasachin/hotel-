import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { getLiveRestaurant } from "@/lib/live-restaurant";
import { listKitchenTickets, publicTicketView } from "@/lib/kitchen-orders";
import { buildFloorView } from "@/lib/restaurant-floor";
import {
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseWaiter,
} from "@/lib/staff-auth";
import { staffClientMeta } from "@/lib/staff-guard";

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

export async function GET(request: Request) {
  const auth = await requireWaiter(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Waiter access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  const table = url.searchParams.get("table")?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  const restaurant = await getLiveRestaurant(slug, table || undefined, false);
  if (!restaurant) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }
  if (table && !restaurant.tableActive) {
    return NextResponse.json({ ok: false, error: "This table is not active." }, { status: 400 });
  }

  const orders = listKitchenTickets(slug)
    .filter((ticket) => !ticket.stayId && !ticket.roomToken && !ticket.cancelled && !ticket.refunded)
    .filter((ticket) => (table ? ticket.table === table : true))
    .filter((ticket) => ticket.kitchen !== "served" || !ticket.paid)
    .slice(0, 40)
    .map(publicTicketView);

  return NextResponse.json(
    {
      ok: true,
      staff: { name: auth.session.name, role: auth.session.role, email: auth.session.email },
      restaurant: {
        slug,
        name: restaurant.name,
        open: restaurant.open,
        acceptingOrders: restaurant.acceptingOrders,
        gstPercent: restaurant.gstPercent,
        table: restaurant.table,
        tableLabel: table ? restaurant.tableLabel : null,
      },
      tables: buildFloorView(slug).filter((row) => row.active),
      categories: restaurant.categories,
      items: restaurant.items,
      orders,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
