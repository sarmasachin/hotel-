import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { previewOffer } from "@/lib/restaurant-offers";
import { loyaltyFor, previewRedeem } from "@/lib/restaurant-loyalty";
import { priceOrder } from "@/lib/restaurant-bill";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";

export async function POST(request: Request) {
  let body: { slug?: string; code?: string; phone?: string; subtotal?: number; redeemPoints?: number };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = body.slug?.trim().toLowerCase() || "";
  const restaurant = getDemoRestaurant(slug, undefined, new Date());
  if (!restaurant) return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`offer:${ip}:${slug}`, 40, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const subtotal = Math.max(0, Math.round(Number(body.subtotal) || 0));
  let couponDiscount = 0;
  let couponCode = "";
  if (body.code?.trim()) {
    const offer = previewOffer(slug, body.code, subtotal);
    if (!offer.ok) return NextResponse.json({ ok: false, error: offer.error }, { status: 400 });
    couponDiscount = offer.discount;
    couponCode = offer.offer.code;
  }

  const phone = (body.phone || "").replace(/\s/g, "");
  const redeem = previewRedeem(slug, phone, Number(body.redeemPoints) || 0, Math.max(0, subtotal - couponDiscount));
  if (!redeem.ok) return NextResponse.json({ ok: false, error: redeem.error }, { status: 400 });

  const priced = priceOrder(
    [{ id: "preview", name: "preview", qty: 1, price: subtotal }],
    restaurant.gstPercent,
    couponDiscount + redeem.discount,
  );
  return NextResponse.json({
    ok: true,
    couponCode,
    couponDiscount,
    loyaltyDiscount: redeem.discount,
    loyaltyPoints: redeem.points,
    loyaltyBalance: phone ? loyaltyFor(slug, phone)?.points || 0 : 0,
    ...priced,
  });
}
