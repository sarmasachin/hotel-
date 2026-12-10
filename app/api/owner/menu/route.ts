import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { setOwnerItemOverride } from "@/lib/owner-menu";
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
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Sign in required." },
      { status: auth.status },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong restaurant." }, { status: 403 });
  }
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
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
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Sign in required." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }

  let body: { slug?: string; itemId?: string; soldOut?: boolean; price?: number };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const itemId = body.itemId?.trim() || "";
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong restaurant." }, { status: 403 });
  }
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
  }
  const exists = restaurant.items.some((item) => item.id === itemId);
  if (!exists) {
    return NextResponse.json({ ok: false, error: "Menu item not found." }, { status: 404 });
  }
  if (typeof body.soldOut !== "boolean" && typeof body.price !== "number") {
    return NextResponse.json({ ok: false, error: "Nothing to update." }, { status: 400 });
  }
  if (typeof body.price === "number" && (!Number.isFinite(body.price) || body.price < 0 || body.price > 100000)) {
    return NextResponse.json({ ok: false, error: "Invalid price." }, { status: 400 });
  }

  setOwnerItemOverride(slug, itemId, {
    soldOut: typeof body.soldOut === "boolean" ? body.soldOut : undefined,
    price: typeof body.price === "number" ? body.price : undefined,
  });

  const next = getDemoRestaurant(slug);
  const item = next?.items.find((entry) => entry.id === itemId);
  return NextResponse.json(
    { ok: true, item },
    { headers: { "Cache-Control": "no-store" } },
  );
}
