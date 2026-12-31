import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { addHotelMenuCategory, deleteHotelMenuCategory } from "@/lib/hotel-menu-admin";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHotelOwner,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireHotelOwner(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseHotelOwner(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

async function readBody(request: Request) {
  try {
    return (await request.json()) as { slug?: string; name?: string };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  const body = await readBody(request);
  if (!body) return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const added = addHotelMenuCategory(slug, body.name || "");
  if (!added.ok) {
    return NextResponse.json(
      { ok: false, error: added.error === "Hotel not found." ? "This hotel couldn't be found. Please refresh and try again." : added.error },
      { status: added.error === "Hotel not found." ? 404 : 400 },
    );
  }
  return NextResponse.json({ ok: true, categories: added.categories }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  const body = await readBody(request);
  if (!body) return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const removed = deleteHotelMenuCategory(slug, body.name || "");
  if (!removed.ok) {
    return NextResponse.json(
      { ok: false, error: removed.error === "Hotel not found." ? "This hotel couldn't be found. Please refresh and try again." : removed.error },
      { status: removed.error === "Hotel not found." ? 404 : 400 },
    );
  }
  return NextResponse.json({ ok: true, categories: removed.categories }, { headers: { "Cache-Control": "no-store" } });
}
