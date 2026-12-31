import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { publicTicketView } from "@/lib/kitchen-orders";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { confirmGatewayPayment } from "@/lib/restaurant-gateway";

export async function POST(request: Request) {
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`gateway-verify:${ip}`, 20, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);
  let body: {
    slug?: string;
    id?: string;
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = body.slug?.trim().toLowerCase() || "";
  const id = body.id?.trim() || "";
  const gatewayOrderId = body.razorpay_order_id?.trim() || "";
  const paymentId = body.razorpay_payment_id?.trim() || "";
  const signature = body.razorpay_signature?.trim() || "";
  if (!slug || !id || !gatewayOrderId || !paymentId || !signature) {
    return NextResponse.json({ ok: false, error: "Payment confirmation is missing. Please try again." }, { status: 400 });
  }
  if (!getDemoRestaurant(slug)) return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  const confirmed = await confirmGatewayPayment(slug, id, { gatewayOrderId, paymentId, signature });
  if (!confirmed.ok) return NextResponse.json({ ok: false, error: confirmed.error }, { status: 400 });
  return NextResponse.json({ ok: true, order: publicTicketView(confirmed.order) }, { headers: { "Cache-Control": "no-store" } });
}
