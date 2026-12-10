import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import {
  isReceptionAction,
  listKitchenTickets,
  markTicketPaid,
  publicTicketView,
  rejectTicketClaim,
} from "@/lib/kitchen-orders";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseReception,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireReceptionSession(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseReception(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

export async function GET(request: Request) {
  const auth = await requireReceptionSession(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Reception access required." : "Sign in required." },
      { status: auth.status },
    );
  }
  const session = auth.session;

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || session.slug).toLowerCase();
  if (slug !== session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong restaurant." }, { status: 403 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
  }

  const orders = listKitchenTickets(slug).map(publicTicketView);
  return NextResponse.json(
    {
      ok: true,
      restaurant: slug,
      staff: { name: session.name, role: session.role, email: session.email },
      orders,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const auth = await requireReceptionSession(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Reception access required." : "Sign in required." },
      { status: auth.status },
    );
  }
  const session = auth.session;
  if (!assertStaffCsrf(session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }

  let body: { slug?: string; id?: string; action?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || session.slug).toLowerCase();
  const id = body.id?.trim() || "";
  const action = body.action?.trim() || "";
  if (slug !== session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong restaurant." }, { status: 403 });
  }
  if (!id || id.length > 32 || !isReceptionAction(action)) {
    return NextResponse.json({ ok: false, error: "Invalid reception update." }, { status: 400 });
  }

  const updated =
    action === "mark_paid"
      ? markTicketPaid(slug, id, session.email)
      : rejectTicketClaim(slug, id);

  if (!updated) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }
  return NextResponse.json(
    { ok: true, order: publicTicketView(updated) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
