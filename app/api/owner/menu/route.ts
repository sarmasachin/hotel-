import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { addOwnerMenuItem, deleteOwnerMenuItem, getOwnerOverrides, setOwnerItemOverride } from "@/lib/owner-menu";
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

export async function GET(request: Request) {
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  return NextResponse.json(
    {
      ok: true,
      restaurant: {
        slug,
        name: restaurant.name,
        upiId: restaurant.upiId,
        open: restaurant.open,
      },
      categories: restaurant.categories,
      items: restaurant.items,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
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

  let body: {
    slug?: string;
    itemId?: string;
    soldOut?: boolean;
    price?: number;
    name?: string;
    category?: string;
    diet?: string;
    detail?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const itemId = body.itemId?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }
  const exists = restaurant.items.some((item) => item.id === itemId);
  if (!exists) {
    return NextResponse.json({ ok: false, error: "This menu item was already removed. Please refresh the menu." }, { status: 404 });
  }
  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : undefined;
  const category = typeof body.category === "string" ? body.category.trim() : undefined;
  const detail = typeof body.detail === "string" ? body.detail.trim().slice(0, 160) : undefined;
  const diet = body.diet === "veg" || body.diet === "nonveg" || body.diet === "egg" ? body.diet : undefined;
  if (
    typeof body.soldOut !== "boolean" &&
    typeof body.price !== "number" &&
    !name &&
    !category &&
    !diet &&
    detail === undefined
  ) {
    return NextResponse.json({ ok: false, error: "No changes to save yet. Please update a field first." }, { status: 400 });
  }
  if (typeof body.price === "number" && (!Number.isFinite(body.price) || body.price < 0 || body.price > 100000)) {
    return NextResponse.json({ ok: false, error: "Please enter a valid price." }, { status: 400 });
  }
  if (name && (name.length < 2 || name.length > 60)) {
    return NextResponse.json({ ok: false, error: "Enter an item name between 2 and 60 characters." }, { status: 400 });
  }
  if (category && !restaurant.categories.includes(category)) {
    return NextResponse.json({ ok: false, error: "Choose a menu category." }, { status: 400 });
  }

  setOwnerItemOverride(slug, itemId, {
    soldOut: typeof body.soldOut === "boolean" ? body.soldOut : undefined,
    price: typeof body.price === "number" ? body.price : undefined,
    name,
    category,
    diet,
    detail,
  });

  const next = getDemoRestaurant(slug);
  const item = next?.items.find((entry) => entry.id === itemId);
  return NextResponse.json(
    { ok: true, item },
    { headers: { "Cache-Control": "no-store" } },
  );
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

  let body: { slug?: string; name?: string; category?: string; diet?: string; price?: number; detail?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  const name = body.name?.trim().replace(/\s+/g, " ") || "";
  const category = body.category?.trim() || "";
  const diet = body.diet === "nonveg" || body.diet === "egg" ? body.diet : body.diet === "veg" ? "veg" : null;
  const price = Number(body.price);
  const detail = (body.detail || "").trim().slice(0, 160);
  if (name.length < 2 || name.length > 60) {
    return NextResponse.json({ ok: false, error: "Enter an item name between 2 and 60 characters." }, { status: 400 });
  }
  if (!restaurant.categories.includes(category) || !diet) {
    return NextResponse.json({ ok: false, error: "Choose category and diet." }, { status: 400 });
  }
  if (!Number.isFinite(price) || price < 0 || price > 100000) {
    return NextResponse.json({ ok: false, error: "Please enter a valid price." }, { status: 400 });
  }

  const idBase = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
  const taken = new Set([...restaurant.items.map((item) => item.id), ...Object.keys(getOwnerOverrides(slug))]);
  let id = idBase;
  let n = 2;
  while (taken.has(id)) {
    id = `${idBase}-${n}`;
    n += 1;
  }

  const created = addOwnerMenuItem(slug, { id, name, category, diet, price: Math.round(price), detail });
  if (!created.ok) {
    return NextResponse.json({ ok: false, error: created.error }, { status: 400 });
  }
  const next = getDemoRestaurant(slug);
  const item = next?.items.find((entry) => entry.id === id);
  return NextResponse.json({ ok: true, item }, { headers: { "Cache-Control": "no-store" } });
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

  let body: { slug?: string; itemId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const itemId = body.itemId?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant?.items.some((item) => item.id === itemId)) {
    return NextResponse.json({ ok: false, error: "This menu item was already removed. Please refresh the menu." }, { status: 404 });
  }
  deleteOwnerMenuItem(slug, itemId);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
