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
  if (!slug) return NextResponse.json({ ok: false, error: "Wrong restaurant." }, { status: 403 });
  const staff = listRestaurantStaff(slug);
  if (!staff) return NextResponse.json({ ok: false, error: "Staff store unavailable." }, { status: 500 });
  return NextResponse.json({ ok: true, staff }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwnerApi(request);
  if (!auth.ok) return auth.response;
  if (!csrfOk(auth.session, request)) {
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }
  let body: { slug?: string; email?: string; name?: string; role?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }
  const slug = ownerSlugOrError(auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "Wrong restaurant." }, { status: 403 });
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
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }
  let body: { slug?: string; email?: string; disabled?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }
  const slug = ownerSlugOrError(auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "Wrong restaurant." }, { status: 403 });
  if (typeof body.disabled !== "boolean") {
    return NextResponse.json({ ok: false, error: "Disabled flag required." }, { status: 400 });
  }
  const updated = setRestaurantStaffDisabled(slug, body.email || "", body.disabled);
  if (!updated.ok) return NextResponse.json({ ok: false, error: updated.error }, { status: 400 });
  recordRestaurantAudit(slug, auth.session.email, body.disabled ? "disable_staff" : "enable_staff", body.email || "");
  return NextResponse.json({ ok: true, staff: listRestaurantStaff(slug) }, { headers: { "Cache-Control": "no-store" } });
}
