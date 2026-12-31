import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { addOwnerTable, deleteOwnerTable, listOwnerTables, renameOwnerTable, setOwnerTableActive } from "@/lib/owner-tables";
import { tableBillTickets } from "@/lib/restaurant-bill-ops";
import { recordRestaurantAudit } from "@/lib/restaurant-ops";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseOwner,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireOwner(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseOwner(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

function ownerSlug(request: Request, sessionSlug: string, raw?: string) {
  const slug = (raw?.trim() || sessionSlug).toLowerCase();
  if (slug !== sessionSlug) return null;
  if (!getDemoRestaurant(slug)) return null;
  return slug;
}

export async function GET(request: Request) {
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  const url = new URL(request.url);
  const slug = ownerSlug(request, auth.session.slug, url.searchParams.get("slug") || undefined);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  return NextResponse.json({ ok: true, tables: listOwnerTables(slug) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  let body: { slug?: string; label?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = ownerSlug(request, auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  const created = addOwnerTable(slug, body.label);
  if (!created.ok) return NextResponse.json({ ok: false, error: created.error }, { status: 400 });
  return NextResponse.json({ ok: true, tables: created.tables }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  let body: { slug?: string; tableId?: string; label?: string; active?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = ownerSlug(request, auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  const tableId = body.tableId?.trim() || "";
  if (typeof body.active === "boolean") {
    if (!body.active && tableBillTickets(slug, tableId).length > 0) {
      return NextResponse.json({ ok: false, error: "Settle this table bill before closing the QR." }, { status: 400 });
    }
    const updated = setOwnerTableActive(slug, tableId, body.active);
    if (!updated.ok) return NextResponse.json({ ok: false, error: updated.error }, { status: 400 });
    recordRestaurantAudit(slug, auth.session.email, body.active ? "open_table" : "close_table", tableId);
    return NextResponse.json({ ok: true, tables: updated.tables }, { headers: { "Cache-Control": "no-store" } });
  }
  const renamed = renameOwnerTable(slug, tableId, body.label || "");
  if (!renamed.ok) return NextResponse.json({ ok: false, error: renamed.error }, { status: 400 });
  return NextResponse.json({ ok: true, tables: renamed.tables }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  let body: { slug?: string; tableId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = ownerSlug(request, auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  const tableId = body.tableId?.trim() || "";
  if (tableBillTickets(slug, tableId).length > 0) {
    return NextResponse.json({ ok: false, error: "Settle this table bill before deleting the table." }, { status: 400 });
  }
  const deleted = deleteOwnerTable(slug, tableId);
  if (!deleted.ok) return NextResponse.json({ ok: false, error: deleted.error }, { status: 400 });
  recordRestaurantAudit(slug, auth.session.email, "delete_table", tableId);
  return NextResponse.json({ ok: true, tables: deleted.tables }, { headers: { "Cache-Control": "no-store" } });
}
