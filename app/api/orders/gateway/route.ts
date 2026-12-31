import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";
import { createGatewayOrder, gatewayPublic } from "@/lib/restaurant-gateway";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug")?.trim().toLowerCase() || "";
  if (!slug || !getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }
  const gateway = gatewayPublic(slug);
  return NextResponse.json(
    { ok: true, enabled: gateway.enabled, keyId: gateway.enabled ? gateway.keyId : "" },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`gateway-create:${ip}`, 12, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);
  let body: { slug?: string; id?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = body.slug?.trim().toLowerCase() || "";
  const id = body.id?.trim() || "";
  if (!slug || !id || id.length > 32) return NextResponse.json({ ok: false, error: "Please select an order and try again." }, { status: 400 });
  if (!getDemoRestaurant(slug)) return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  const created = await createGatewayOrder(slug, id);
  if (!created.ok) {
    const status = created.error === "Online payment is not configured." ? 409 : 400;
    return NextResponse.json({ ok: false, error: created.error }, { status });
  }
  return NextResponse.json(created, { headers: { "Cache-Control": "no-store" } });
}
