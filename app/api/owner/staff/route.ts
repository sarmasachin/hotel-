import { NextResponse } from "next/server";
import { csrfOk, ownerSlugOrError, requireOwnerApi } from "@/lib/owner-api";
import { createRestaurantStaff, listRestaurantStaff, setRestaurantStaffDisabled } from "@/lib/restaurant-staff";
import { recordRestaurantAudit } from "@/lib/restaurant-ops";
import { assertSameOrigin, sameOriginFailedJson } from "@/lib/staff-guard";

export async function GET(request: Request) {
  const auth = await requireOwnerApi(request);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const slug = ownerSlugOrError(auth.session.slug, url.searchParams.get("slug"));
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  const staff = listRestaurantStaff(slug);
  if (!staff) return NextResponse.json({ ok: false, error: "Staff accounts are temporarily unavailable. Please try again in a moment." }, { status: 500 });
  return NextResponse.json({ ok: true, staff }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwnerApi(request);
  if (!auth.ok) return auth.response;
  if (!csrfOk(auth.session, request)) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  let body: { slug?: string; email?: string; name?: string; role?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = ownerSlugOrError(auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  const created = createRestaurantStaff({ ...body, slug });
  if (!created.ok) return NextResponse.json({ ok: false, error: created.error }, { status: 400 });
  recordRestaurantAudit(slug, auth.session.email, "add_staff", created.staff.email);
  return NextResponse.json({ ok: true, staff: created.staff, password: created.password }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwnerApi(request);
  if (!auth.ok) return auth.response;
  if (!csrfOk(auth.session, request)) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  let body: { slug?: string; email?: string; disabled?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = ownerSlugOrError(auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  if (typeof body.disabled !== "boolean") {
    return NextResponse.json({ ok: false, error: "Please choose whether to enable or disable this account." }, { status: 400 });
  }
  const updated = setRestaurantStaffDisabled(slug, body.email || "", body.disabled);
  if (!updated.ok) return NextResponse.json({ ok: false, error: updated.error }, { status: 400 });
  recordRestaurantAudit(slug, auth.session.email, body.disabled ? "disable_staff" : "enable_staff", body.email || "");
  return NextResponse.json({ ok: true, staff: listRestaurantStaff(slug) }, { headers: { "Cache-Control": "no-store" } });
}
