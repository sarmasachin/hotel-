import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { addReservation } from "@/lib/restaurant-reservations";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";

export async function POST(request: Request) {
  let body: { slug?: string; name?: string; phone?: string; party?: number; date?: string; time?: string; note?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }
  const slug = body.slug?.trim().toLowerCase() || "";
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
  }
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`reserve:${ip}:${slug}`, 8, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);
  const saved = addReservation(slug, body);
  if (!saved.ok) return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
  return NextResponse.json({ ok: true, reservation: { id: saved.reservation.id, status: saved.reservation.status } });
}
