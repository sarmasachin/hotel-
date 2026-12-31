import { NextResponse } from "next/server";
import { csrfOk, ownerSlugOrError, requireOwnerApi } from "@/lib/owner-api";
import { assertSameOrigin, sameOriginFailedJson } from "@/lib/staff-guard";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { deleteOffer, listOffers, saveOffer, setOfferActive } from "@/lib/restaurant-offers";
import { listStock } from "@/lib/restaurant-inventory";
import { adjustStock, listStockMoves, receiveStock, wasteStock } from "@/lib/restaurant-stock";
import { listReservations, updateReservation } from "@/lib/restaurant-reservations";
import { listLoyalty } from "@/lib/restaurant-loyalty";
import { ownerHomeOps } from "@/lib/restaurant-floor";
import { listOwnerTables } from "@/lib/owner-tables";
import { recordRestaurantAudit } from "@/lib/restaurant-ops";

export async function GET(request: Request) {
  const auth = await requireOwnerApi(request);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const slug = ownerSlugOrError(auth.session.slug, url.searchParams.get("slug"));
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  const restaurant = getDemoRestaurant(slug);
  const stock = new Map(listStock(slug).map((row) => [row.itemId, row]));
  return NextResponse.json(
    {
      ok: true,
      offers: listOffers(slug),
      inventory: (restaurant?.items || []).map((item) => ({
        id: item.id,
        name: item.name,
        stock: stock.get(item.id)?.stock ?? null,
        lowAt: stock.get(item.id)?.lowAt ?? 3,
      })),
      reservations: listReservations(slug),
      loyalty: listLoyalty(slug),
      stockMoves: listStockMoves(slug),
      tables: listOwnerTables(slug).filter((table) => table.active !== false),
      ...ownerHomeOps(slug),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwnerApi(request);
  if (!auth.ok) return auth.response;
  if (!csrfOk(auth.session, request)) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: {
    slug?: string;
    action?: string;
    id?: string;
    code?: string;
    kind?: string;
    value?: number;
    minSubtotal?: number;
    active?: boolean;
    itemId?: string;
    stock?: number | null;
    lowAt?: number;
    qty?: number;
    reason?: string;
    status?: "pending" | "confirmed" | "seated" | "cancelled";
    table?: string | null;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = ownerSlugOrError(auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  const action = body.action?.trim() || "";

  if (action === "save_offer") {
    const saved = saveOffer(slug, body);
    if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
    recordRestaurantAudit(slug, auth.session.email, "offer", saved.offer.code);
    return NextResponse.json({ ok: true, offer: saved.offer });
  }
  if (action === "toggle_offer") {
    const saved = setOfferActive(slug, body.id || "", body.active === true);
    if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
    return NextResponse.json({ ok: true, offer: saved.offer });
  }
  if (action === "delete_offer") {
    const saved = deleteOffer(slug, body.id || "");
    if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (action === "set_stock") {
    const saved = adjustStock(
      slug,
      body.itemId || "",
      body.stock == null ? null : Number(body.stock),
      body.lowAt,
      body.reason,
      auth.session.email,
    );
    if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
    recordRestaurantAudit(slug, auth.session.email, "stock", body.itemId || "");
    return NextResponse.json({ ok: true, stock: saved.stock });
  }
  if (action === "receive_stock") {
    const saved = receiveStock(slug, body.itemId || "", body.qty, body.reason, auth.session.email);
    if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
    recordRestaurantAudit(slug, auth.session.email, "stock_receive", `${body.itemId || ""} · ${body.qty || 0}`);
    return NextResponse.json({ ok: true, stock: saved.stock });
  }
  if (action === "waste_stock") {
    const saved = wasteStock(slug, body.itemId || "", body.qty, body.reason, auth.session.email);
    if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
    recordRestaurantAudit(slug, auth.session.email, "stock_waste", `${body.itemId || ""} · ${body.qty || 0}`);
    return NextResponse.json({ ok: true, stock: saved.stock });
  }
  if (action === "reservation") {
    const saved = updateReservation(slug, body.id || "", { status: body.status, table: body.table });
    if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
    recordRestaurantAudit(slug, auth.session.email, "reservation", `${saved.reservation.id} · ${saved.reservation.status}`);
    return NextResponse.json({ ok: true, reservation: saved.reservation });
  }
  return NextResponse.json({ ok: false, error: "Couldn't save this setting. Please refresh and try again." }, { status: 400 });
}
