import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { listHotelMenu } from "@/lib/hotel-menu-admin";
import { withHotelMenuPhoto } from "@/lib/hotel-menu-photos";
import { deleteMenuPhoto, saveMenuPhoto } from "@/lib/menu-photo";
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

function findItem(slug: string, itemId: string) {
  const menu = listHotelMenu(slug);
  return menu?.items.find((item) => item.id === itemId) || null;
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

  const form = await request.formData();
  const slug = String(form.get("slug") || auth.session.slug)
    .trim()
    .toLowerCase();
  const itemId = String(form.get("itemId") || "").trim();
  const file = form.get("photo");
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!itemId) {
    return NextResponse.json({ ok: false, error: "Please select a menu item and try again." }, { status: 400 });
  }
  const item = findItem(slug, itemId);
  if (!item) {
    return NextResponse.json({ ok: false, error: "This menu item was already removed. Please refresh the menu." }, { status: 404 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "Please choose a photo to upload." }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const saved = saveMenuPhoto(slug, itemId, file.type, bytes);
  if (!saved.ok) {
    return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
  }

  return NextResponse.json(
    { ok: true, item: withHotelMenuPhoto(slug, item) },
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
        error: auth.status === 403 ? "You don't have permission to access the hotel dashboard." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; itemId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const itemId = body.itemId?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!itemId) {
    return NextResponse.json({ ok: false, error: "Please select a menu item and try again." }, { status: 400 });
  }
  const item = findItem(slug, itemId);
  if (!item) {
    return NextResponse.json({ ok: false, error: "This menu item was already removed. Please refresh the menu." }, { status: 404 });
  }

  deleteMenuPhoto(slug, itemId);
  return NextResponse.json(
    { ok: true, item: withHotelMenuPhoto(slug, item) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
