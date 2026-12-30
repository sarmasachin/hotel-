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
        error: auth.status === 403 ? "Hotel owner access required." : "Sign in required.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }
  const body = await readBody(request);
  if (!body) return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong hotel." }, { status: 403 });
  }
  const added = addHotelMenuCategory(slug, body.name || "");
  if (!added.ok) {
    return NextResponse.json({ ok: false, error: added.error }, { status: added.error === "Hotel not found." ? 404 : 400 });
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
        error: auth.status === 403 ? "Hotel owner access required." : "Sign in required.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }
  const body = await readBody(request);
  if (!body) return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong hotel." }, { status: 403 });
  }
  const removed = deleteHotelMenuCategory(slug, body.name || "");
  if (!removed.ok) {
    return NextResponse.json(
      { ok: false, error: removed.error },
      { status: removed.error === "Hotel not found." ? 404 : 400 },
    );
  }
  return NextResponse.json({ ok: true, categories: removed.categories }, { headers: { "Cache-Control": "no-store" } });
}
