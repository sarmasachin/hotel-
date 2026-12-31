import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  addHotelMenuItem,
  deleteHotelMenuItem,
  listHotelMenu,
  updateHotelMenuItem,
} from "@/lib/hotel-menu-admin";
import { withHotelMenuPhoto, withHotelMenuPhotos } from "@/lib/hotel-menu-photos";
import { deleteMenuPhoto } from "@/lib/menu-photo";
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

function slugFromAuth(request: Request, bodySlug?: string) {
  const url = new URL(request.url);
  return (bodySlug?.trim() || url.searchParams.get("slug")?.trim() || "").toLowerCase();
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

  const slug = slugFromAuth(request) || auth.session.slug;
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }

  const menu = listHotelMenu(slug);
  if (!menu) {
    return NextResponse.json({ ok: false, error: "This hotel couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  return NextResponse.json(
    { ok: true, menu: { ...menu, items: withHotelMenuPhotos(slug, menu.items) } },
    { headers: { "Cache-Control": "no-store" } },
  );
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
    name?: string;
    category?: string;
    price?: number;
    detail?: string;
    serves?: string;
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

  const item = addHotelMenuItem(slug, body);
  if (!item) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid dish name, category, price, and serving size." },
      { status: 400 },
    );
  }

  return NextResponse.json(
    { ok: true, item: withHotelMenuPhoto(slug, item) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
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
    itemId?: string;
    name?: string;
    category?: string;
    price?: number;
    detail?: string | null;
    serves?: string;
    soldOut?: boolean;
  };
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

  const hasPatch =
    typeof body.name === "string" ||
    typeof body.category === "string" ||
    typeof body.price === "number" ||
    body.detail === null ||
    typeof body.detail === "string" ||
    typeof body.serves === "string" ||
    typeof body.soldOut === "boolean";
  if (!hasPatch) {
    return NextResponse.json({ ok: false, error: "No changes to save yet. Please update a field first." }, { status: 400 });
  }

  const item = updateHotelMenuItem(slug, itemId, body);
  if (!item) {
    return NextResponse.json(
      { ok: false, error: "Couldn't update this menu item. Please check the details and try again." },
      { status: 400 },
    );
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

  const result = deleteHotelMenuItem(slug, itemId);
  if (!result) {
    return NextResponse.json({ ok: false, error: "This menu item was already removed. Please refresh the menu." }, { status: 404 });
  }
  deleteMenuPhoto(slug, itemId);

  return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
}
