import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import { getHotelSettings } from "@/lib/hotel-store";
import {
  addOwnerTable,
  deleteOwnerTable,
  listOwnerTables,
  renameOwnerTable,
  setOwnerTableActive,
} from "@/lib/owner-tables";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHotelOwner,
} from "@/lib/staff-auth";
import { assertSameOrigin, readCsrfHeader, sameOriginFailedJson, staffClientMeta } from "@/lib/staff-guard";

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

function tablePayload(slug: string) {
  const settings = getHotelSettings(slug);
  const tables = listOwnerTables(slug).map((t) => ({
    id: t.id,
    label: t.label,
    active: t.active !== false,
    qrPath: `/${slug}?table=${encodeURIComponent(t.id)}`,
  }));
  return {
    slug,
    hotelName: settings?.name || "Hotel",
    menuPath: `/${slug}`,
    takeawayPath: `/${slug}?takeaway=1`,
    tables,
  };
}

export async function GET(request: Request) {
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Hotel owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account." }, { status: 403 });
  }
  return NextResponse.json({ ok: true, ...tablePayload(slug) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Hotel owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; action?: string; id?: string; label?: string; active?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }
  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account." }, { status: 403 });
  }

  const action = String(body.action || "").trim();
  let result: { ok: boolean; error?: string };
  if (action === "add") result = addOwnerTable(slug, body.label);
  else if (action === "rename") result = renameOwnerTable(slug, String(body.id || ""), String(body.label || ""));
  else if (action === "toggle") result = setOwnerTableActive(slug, String(body.id || ""), Boolean(body.active));
  else if (action === "delete") result = deleteOwnerTable(slug, String(body.id || ""));
  else return NextResponse.json({ ok: false, error: "Unsupported table action." }, { status: 400 });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error || "Could not update tables." }, { status: 400 });
  }
  recordHotelAudit({
    slug,
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: `restaurant.table_${action}`,
    summary: `Restaurant table ${action}: ${body.label || body.id || ""}`.trim(),
  });
  return NextResponse.json({ ok: true, ...tablePayload(slug) }, { headers: { "Cache-Control": "no-store" } });
}
