import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { getKitchenTicket } from "@/lib/kitchen-orders";
import { addFeedback } from "@/lib/restaurant-ops";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";

export async function POST(request: Request) {
  let body: { slug?: string; orderId?: string; rating?: number; comment?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = body.slug?.trim().toLowerCase() || "";
  const orderId = body.orderId?.trim() || "";
  const rating = Number(body.rating);
  const comment = (body.comment || "").trim().slice(0, 240);
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }
  const ticket = getKitchenTicket(slug, orderId);
  if (!ticket || ticket.stayId || ticket.cancelled) {
    return NextResponse.json({ ok: false, error: "This order couldn't be found. Please refresh the page." }, { status: 404 });
  }
  if (ticket.kitchen !== "served") {
    return NextResponse.json({ ok: false, error: "Feedback opens after the order is served." }, { status: 400 });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ ok: false, error: "Choose a rating from 1 to 5." }, { status: 400 });
  }
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`feedback:${ip}:${slug}`, 10, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);
  const saved = addFeedback({
    slug,
    orderId,
    tableLabel: ticket.tableLabel,
    rating,
    comment,
  });
  if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 409 });
  return NextResponse.json({ ok: true, feedback: saved.feedback }, { headers: { "Cache-Control": "no-store" } });
}
