import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { recordHotelAudit } from "@/lib/hotel-audit";
import {
  changeHotelOwnerPassword,
  createHotelStaff,
  deleteHotelStaff,
  ensureDefaultHotelStaff,
  listHotelStaff,
  resetHotelStaffPassword,
  setHotelStaffDisabled,
  updateHotelStaff,
} from "@/lib/hotel-staff-admin";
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
  ensureDefaultHotelStaff();
  const staff = listHotelStaff(slug);
  if (!staff) {
    return NextResponse.json({ ok: false, error: "Couldn't load staff accounts right now. Please refresh." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, staff }, { headers: { "Cache-Control": "no-store" } });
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

  let body: {
    slug?: string;
    action?: string;
    currentEmail?: string;
    email?: string;
    name?: string;
    role?: string;
    password?: string;
    currentPassword?: string;
    newPassword?: string;
    disabled?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }

  const action = (body.action || "create").trim();
  if (action === "create") {
    const result = createHotelStaff({
      slug,
      email: body.email,
      name: body.name,
      role: body.role,
      password: body.password,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "staff.create",
      summary: `Created ${result.staff.role} ${result.staff.email}`,
      meta: { email: result.staff.email, role: result.staff.role },
    });
    return NextResponse.json(
      { ok: true, staff: result.staff, password: result.password },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "disable") {
    const result = setHotelStaffDisabled({
      slug,
      email: body.email,
      disabled: body.disabled,
      actorEmail: auth.session.email,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: result.staff.disabled ? "staff.disable" : "staff.enable",
      summary: `${result.staff.disabled ? "Disabled" : "Enabled"} ${result.staff.email}`,
      meta: { email: result.staff.email, disabled: result.staff.disabled },
    });
    return NextResponse.json(
      { ok: true, staff: result.staff },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "change_own_password") {
    const result = await changeHotelOwnerPassword({
      slug,
      email: auth.session.email,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "owner.password",
      summary: "Owner changed their password",
    });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  if (action === "reset_password") {
    const result = resetHotelStaffPassword({
      slug,
      email: body.email,
      password: body.password,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "staff.reset_password",
      summary: `Reset password for ${result.email}`,
      meta: { email: result.email },
    });
    return NextResponse.json(
      { ok: true, email: result.email, password: result.password },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "update") {
    const result = updateHotelStaff({
      slug,
      currentEmail: body.currentEmail || body.email,
      email: body.email,
      name: body.name,
      role: body.role,
      actorEmail: auth.session.email,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "staff.update",
      summary: `Updated ${result.previousEmail} → ${result.staff.name} (${result.staff.email}, ${result.staff.role})`,
      meta: { previousEmail: result.previousEmail, email: result.staff.email, role: result.staff.role },
    });
    return NextResponse.json(
      { ok: true, previousEmail: result.previousEmail, staff: result.staff },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "delete") {
    const result = deleteHotelStaff({
      slug,
      email: body.email,
      actorEmail: auth.session.email,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "staff.delete",
      summary: `Deleted ${result.role} ${result.email}`,
      meta: { email: result.email, role: result.role },
    });
    return NextResponse.json(
      { ok: true, email: result.email, name: result.name },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json({ ok: false, error: "We couldn't complete this staff action. Please refresh and try again." }, { status: 400 });
}
