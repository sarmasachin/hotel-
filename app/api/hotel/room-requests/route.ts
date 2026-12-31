import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  completeHotelRoomRequest,
  hotelRoomRequestLabel,
  listHotelRoomRequests,
} from "@/lib/hotel-room-requests";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseFrontDesk,
  staffCanUseHotelOwner,
  staffCanUseHousekeeping,
} from "@/lib/staff-auth";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireDesk(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseHotelOwner(session) && !staffCanUseFrontDesk(session) && !staffCanUseHousekeeping(session)) {
    return { ok: false as const, status: 403 as const };
  }
  return { ok: true as const, session };
}

function publicRows(slug: string) {
  return listHotelRoomRequests(slug).map((row) => ({
    id: row.id,
    roomLabel: row.roomLabel,
    kind: row.kind,
    label: hotelRoomRequestLabel(row.kind),
    note: row.note || "",
    status: row.status,
    createdAt: row.createdAt,
  }));
}

export async function GET(request: Request) {
  const auth = await requireDesk(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Hotel staff access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  return NextResponse.json({ ok: true, requests: publicRows(slug) }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireDesk(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Hotel staff access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  let body: { slug?: string; id?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const id = body.id?.trim() || "";
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!id) return NextResponse.json({ ok: false, error: "Please select a request and try again." }, { status: 400 });
  const done = completeHotelRoomRequest(slug, id);
  if (!done) return NextResponse.json({ ok: false, error: "This request couldn't be found. Please refresh the page." }, { status: 404 });
  return NextResponse.json({ ok: true, requests: publicRows(slug) }, { headers: { "Cache-Control": "no-store" } });
}
