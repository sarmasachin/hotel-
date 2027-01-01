import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { clearHotelAudit, listHotelAudit } from "@/lib/hotel-audit";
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

export async function GET(request: Request) {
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

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const limit = Number(url.searchParams.get("limit") || 80);
  const entries = listHotelAudit(slug, limit);
  return NextResponse.json(
    { ok: true, entries },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "You don't have permission to clear the audit log." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json(
      { ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json(
      { ok: false, error: "This property is not available in your account. Please select your hotel again." },
      { status: 403 },
    );
  }

  const removed = clearHotelAudit(slug);
  return NextResponse.json(
    { ok: true, removed },
    { headers: { "Cache-Control": "no-store" } },
  );
}
