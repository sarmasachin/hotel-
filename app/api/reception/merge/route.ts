import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { listOpenTableMerges, mergeTables, publicTableMerge, unmergeTables } from "@/lib/restaurant-merge";
import { recordRestaurantAudit } from "@/lib/restaurant-ops";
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

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireReceptionSession(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Reception access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  const session = auth.session;
  if (!assertStaffCsrf(session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; action?: string; tables?: unknown; mergeId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || session.slug).toLowerCase();
  if (slug !== session.slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  if (!getDemoRestaurant(slug)) return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });

  const action = body.action?.trim() || "";
  if (action === "merge") {
    const tables = Array.isArray(body.tables) ? body.tables.filter((id): id is string => typeof id === "string") : [];
    const merged = mergeTables(slug, tables);
    if (!merged.ok) return NextResponse.json({ ok: false, error: merged.error }, { status: 400 });
    recordRestaurantAudit(slug, session.email, "table_merge", publicTableMerge(slug, merged.merge).label);
    return NextResponse.json({ ok: true, merges: listOpenTableMerges(slug).map((merge) => publicTableMerge(slug, merge)) });
  }
  if (action === "unmerge") {
    const mergeId = body.mergeId?.trim() || "";
    const current = listOpenTableMerges(slug).find((merge) => merge.id === mergeId);
    const undone = unmergeTables(slug, mergeId);
    if (!undone.ok) return NextResponse.json({ ok: false, error: undone.error }, { status: 400 });
    recordRestaurantAudit(slug, session.email, "table_unmerge", current ? publicTableMerge(slug, current).label : mergeId);
    return NextResponse.json({ ok: true, merges: listOpenTableMerges(slug).map((merge) => publicTableMerge(slug, merge)) });
  }
  return NextResponse.json({ ok: false, error: "Please select valid tables to merge and try again." }, { status: 400 });
}
