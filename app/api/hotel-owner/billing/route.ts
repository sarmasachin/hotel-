import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getOwnerBillingView, payOwnerInvoice, startOwnerPlan } from "@/lib/hotel-owner-billing";
import { recordHotelAudit } from "@/lib/hotel-audit";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHotelOwner,
  staffHomeSlugForEmail,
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

function ownerHome(email: string, sessionSlug: string) {
  return staffHomeSlugForEmail(email) || sessionSlug.trim().toLowerCase();
}

export async function GET(request: Request) {
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  return NextResponse.json(
    { ok: true, billing: getOwnerBillingView(auth.session.email, ownerHome(auth.session.email, auth.session.slug)) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireHotelOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; action?: string; planId?: string; invoiceId?: string; reference?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const home = ownerHome(auth.session.email, auth.session.slug);
  const action = (body.action || "").trim();

  if (action === "start") {
    const result = startOwnerPlan(auth.session.email, home, body.planId || "");
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "billing_invoice",
      summary: `Created ${result.invoice.planId} invoice`,
    });
    return NextResponse.json({ ok: true, billing: result.billing }, { headers: { "Cache-Control": "no-store" } });
  }

  if (action === "pay") {
    const result = payOwnerInvoice(auth.session.email, home, body.invoiceId || "", body.reference || "");
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "billing_paid",
      summary: "Recorded software plan payment",
    });
    return NextResponse.json({ ok: true, billing: result.billing }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json({ ok: false, error: "We couldn't complete this billing request. Please refresh and try again." }, { status: 400 });
}
