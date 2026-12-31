import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoHotelMeta } from "@/lib/hotel-store";
import {
  isKitchenStatus,
  listKitchenTickets,
  publicTicketView,
  updateKitchenStatus,
} from "@/lib/kitchen-orders";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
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
  if (!getDemoHotelMeta(slug)) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  const orders = listKitchenTickets(slug).map(publicTicketView);
  return NextResponse.json(
    {
      ok: true,
      hotel: slug,
      staff: {
        name: auth.session.name,
        role: auth.session.role,
        email: auth.session.email,
        venue: auth.session.venue,
      },
      orders,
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

  let body: { slug?: string; id?: string; kitchen?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const id = body.id?.trim() || "";
  const kitchen = body.kitchen?.trim() || "";
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!id || id.length > 32 || !isKitchenStatus(kitchen)) {
    return NextResponse.json({ ok: false, error: "Couldn't update this room-service order. Please try again." }, { status: 400 });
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
