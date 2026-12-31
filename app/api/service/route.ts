import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { findOwnerTable } from "@/lib/owner-tables";
import { addServiceRequest } from "@/lib/restaurant-ops";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";

export async function POST(request: Request) {
  let body: { slug?: string; table?: string; kind?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = body.slug?.trim().toLowerCase() || "";
  const table = body.table?.trim() || "";
  const kind = body.kind === "bill" ? "bill" : body.kind === "waiter" ? "waiter" : null;
  const restaurant = getDemoRestaurant(slug, table);
  const saved = findOwnerTable(slug, table);
  if (!restaurant || !saved || !kind) {
    return NextResponse.json({ ok: false, error: "This table QR is not active." }, { status: 400 });
  }
  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`service:${ip}:${slug}:${table}`, 8, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);
  const requestRow = addServiceRequest({
    slug,
    table,
    tableLabel: saved.label,
    kind,
  });
  return NextResponse.json({ ok: true, request: requestRow }, { headers: { "Cache-Control": "no-store" } });
}
