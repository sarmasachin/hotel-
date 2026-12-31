import { NextResponse } from "next/server";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { applyGatewayWebhook, gatewaySecrets, verifyWebhookSignature } from "@/lib/restaurant-gateway";

export async function POST(request: Request) {
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`gateway-webhook:${ip}`, 60, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature")?.trim() || "";
  let payload: {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string; notes?: { slug?: string; orderId?: string } } } };
  };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const payment = payload.payload?.payment?.entity;
  const slug = payment?.notes?.slug?.trim().toLowerCase() || "";
  const orderId = payment?.notes?.orderId?.trim() || "";
  const paymentId = payment?.id?.trim() || "";
  const gatewayOrderId = payment?.order_id?.trim() || "";
  if (!slug || !orderId || !paymentId || !gatewayOrderId) {
    return NextResponse.json({ ok: false, error: "Please select a payment and try again." }, { status: 400 });
  }
  const secrets = gatewaySecrets(slug);
  if (!secrets?.webhookSecret) {
    return NextResponse.json({ ok: false, error: "Payment updates are temporarily unavailable. Please try again later." }, { status: 503 });
  }
  if (!signature || !verifyWebhookSignature(secrets.webhookSecret, rawBody, signature)) {
    return NextResponse.json({ ok: false, error: "We couldn't verify this payment update." }, { status: 400 });
  }
  if (payload.event !== "payment.captured") return NextResponse.json({ ok: true, ignored: true });
  const applied = await applyGatewayWebhook(slug, paymentId, gatewayOrderId, orderId);
  if (!applied.ok) return NextResponse.json({ ok: false, error: applied.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
