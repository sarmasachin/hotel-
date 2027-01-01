import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { getHotelBillingSettings } from "@/lib/hotel-billing-settings";
import { getDemoHotelMeta } from "@/lib/hotel-store";
import {
  getKitchenTicket,
  isKitchenStatus,
  isPaidMethod,
  listKitchenTickets,
  markTicketPaid,
  publicTicketView,
  rejectTicketClaim,
  updateKitchenStatus,
} from "@/lib/kitchen-orders";
import { closeServiceRequest, listServiceRequests } from "@/lib/restaurant-ops";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseFrontDesk,
  staffCanUseRoomService,
} from "@/lib/staff-auth";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireRoomService(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseRoomService(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

export async function GET(request: Request) {
  const auth = await requireRoomService(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Room service access required." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const meta = getDemoHotelMeta(slug);
  if (!meta) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found. Please refresh and try again." }, { status: 404 });
  }
  const billing = getHotelBillingSettings(slug);
  const orders = listKitchenTickets(slug).map((ticket) => ({
    ...publicTicketView(ticket),
    email: ticket.email || "",
  }));
  const serviceRequests = listServiceRequests(slug).filter((row) => row.status === "open");
  return NextResponse.json(
    {
      ok: true,
      hotel: slug,
      hotelName: meta.name,
      gstin: billing?.gstin || "",
      canSendBill: staffCanUseFrontDesk(auth.session),
      staff: {
        name: auth.session.name,
        role: auth.session.role,
        email: auth.session.email,
        venue: auth.session.venue,
      },
      orders,
      serviceRequests,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const auth = await requireRoomService(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Room service access required." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: {
    slug?: string;
    id?: string;
    kitchen?: string;
    action?: string;
    paidMethod?: string;
    requestId?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }

  const action = body.action?.trim() || "";
  if (action === "close_request") {
    const requestId = body.requestId?.trim() || "";
    if (!requestId) {
      return NextResponse.json({ ok: false, error: "Please select a table request first." }, { status: 400 });
    }
    const closed = closeServiceRequest(slug, requestId, auth.session.email);
    if (!closed) {
      return NextResponse.json({ ok: false, error: "This table request couldn't be found." }, { status: 404 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "restaurant.request_done",
      summary: `Closed ${closed.kind === "bill" ? "bill" : "waiter"} request for ${closed.tableLabel}`,
      meta: { requestId: closed.id, table: closed.table, kind: closed.kind },
    });
    return NextResponse.json({ ok: true, request: closed }, { headers: { "Cache-Control": "no-store" } });
  }

  const id = body.id?.trim() || "";
  if (!id || id.length > 32) {
    return NextResponse.json({ ok: false, error: "Couldn't find this order. Please refresh and try again." }, { status: 400 });
  }

  if (action === "mark_paid" || action === "reject_claim") {
    const current = getKitchenTicket(slug, id);
    if (!current) {
      return NextResponse.json({ ok: false, error: "This order couldn't be found. Please refresh the page." }, { status: 404 });
    }
    if (current.roomToken || current.stayId) {
      return NextResponse.json(
        { ok: false, error: "Room-service orders are settled from the guest room bill." },
        { status: 409 },
      );
    }
    if (current.cancelled) {
      return NextResponse.json({ ok: false, error: "Cancelled orders cannot be updated." }, { status: 409 });
    }
    if (action === "mark_paid") {
      const method = body.paidMethod && isPaidMethod(body.paidMethod) ? body.paidMethod : "cash";
      const updated = markTicketPaid(slug, id, auth.session.email, method);
      if (!updated) {
        return NextResponse.json({ ok: false, error: "This order couldn't be found. Please refresh the page." }, { status: 404 });
      }
      recordHotelAudit({
        slug,
        actorEmail: auth.session.email,
        actorRole: auth.session.role,
        action: "restaurant.order_paid",
        summary: `Marked order ${updated.id} (${updated.tableLabel}) paid via ${method.toUpperCase()}`,
        meta: { orderId: updated.id, total: updated.total, paidMethod: method },
      });
      return NextResponse.json(
        { ok: true, order: publicTicketView(updated) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const updated = rejectTicketClaim(slug, id);
    if (!updated) {
      return NextResponse.json({ ok: false, error: "This order couldn't be found. Please refresh the page." }, { status: 404 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "restaurant.claim_rejected",
      summary: `Rejected UPI claim for order ${updated.id} (${updated.tableLabel})`,
      meta: { orderId: updated.id },
    });
    return NextResponse.json(
      { ok: true, order: publicTicketView(updated) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const kitchen = body.kitchen?.trim() || "";
  if (!isKitchenStatus(kitchen)) {
    return NextResponse.json({ ok: false, error: "Couldn't update this order. Please try again." }, { status: 400 });
  }

  const updated = updateKitchenStatus(slug, id, kitchen);
  if (!updated) {
    return NextResponse.json({ ok: false, error: "This order couldn't be found. Please refresh the page." }, { status: 404 });
  }
  return NextResponse.json(
    { ok: true, order: publicTicketView(updated) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
