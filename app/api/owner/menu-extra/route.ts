import { NextResponse } from "next/server";
import { csrfOk, ownerSlugOrError, requireOwnerApi } from "@/lib/owner-api";
import { getDemoRestaurant, restaurantCategoryBase } from "@/lib/demo-menu";
import {
  addOwnerCategory,
  deleteOwnerCategory,
  renameOwnerCategory,
  setOwnerModifiers,
} from "@/lib/owner-menu";
import { saveMenuPhoto } from "@/lib/menu-photo";
import { recordRestaurantAudit } from "@/lib/restaurant-ops";
import { assertSameOrigin, sameOriginFailedJson } from "@/lib/staff-guard";

async function guard(request: Request) {
  if (!assertSameOrigin(request)) return { ok: false as const, response: sameOriginFailedJson() };
  const auth = await requireOwnerApi(request);
  if (!auth.ok) return auth;
  if (!csrfOk(auth.session, request)) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 }) };
  }
  return auth;
}

export async function POST(request: Request) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const slug = ownerSlugOrError(auth.session.slug, String(form.get("slug") || ""));
    const itemId = String(form.get("itemId") || "").trim();
    const file = form.get("photo");
    if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
    const restaurant = getDemoRestaurant(slug);
    if (!restaurant?.items.some((item) => item.id === itemId)) {
      return NextResponse.json({ ok: false, error: "This menu item was already removed. Please refresh the menu." }, { status: 404 });
    }
    if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "Please choose a photo to upload." }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    const saved = saveMenuPhoto(slug, itemId, file.type, bytes);
    if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
    recordRestaurantAudit(slug, auth.session.email, "menu_photo", itemId);
    return NextResponse.json({ ok: true, image: saved.url }, { headers: { "Cache-Control": "no-store" } });
  }

  let body: { slug?: string; action?: string; name?: string; from?: string; to?: string; itemId?: string; modifiers?: { id?: string; name?: string; price?: number }[] };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = ownerSlugOrError(auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  const base = restaurantCategoryBase();

  if (body.action === "add_category") {
    const added = addOwnerCategory(slug, body.name || "", base);
    if (!added.ok) return NextResponse.json({ ok: false, error: added.error }, { status: 400 });
    return NextResponse.json({ ok: true, categories: added.categories }, { headers: { "Cache-Control": "no-store" } });
  }
  if (body.action === "rename_category") {
    const restaurant = getDemoRestaurant(slug);
    const renamed = renameOwnerCategory(slug, body.from || "", body.to || "", base, restaurant?.items || []);
    if (!renamed.ok) return NextResponse.json({ ok: false, error: renamed.error }, { status: 400 });
    return NextResponse.json({ ok: true, categories: renamed.categories }, { headers: { "Cache-Control": "no-store" } });
  }
  if (body.action === "delete_category") {
    const restaurant = getDemoRestaurant(slug);
    const used = (restaurant?.items || []).map((item) => item.category);
    const deleted = deleteOwnerCategory(slug, body.name || "", base, used);
    if (!deleted.ok) return NextResponse.json({ ok: false, error: deleted.error }, { status: 400 });
    return NextResponse.json({ ok: true, categories: deleted.categories }, { headers: { "Cache-Control": "no-store" } });
  }
  if (body.action === "modifiers") {
    const itemId = body.itemId?.trim() || "";
    const restaurant = getDemoRestaurant(slug);
    if (!restaurant?.items.some((item) => item.id === itemId)) {
      return NextResponse.json({ ok: false, error: "This menu item was already removed. Please refresh the menu." }, { status: 404 });
    }
    const saved = setOwnerModifiers(
      slug,
      itemId,
      (body.modifiers || []).map((modifier) => ({
        id: modifier.id || "",
        name: modifier.name || "",
        price: Number(modifier.price),
      })),
    );
    if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
    return NextResponse.json({ ok: true, modifiers: saved.modifiers }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ ok: false, error: "Couldn't update this menu item. Please check the details and try again." }, { status: 400 });
}
