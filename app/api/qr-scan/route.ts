import { NextResponse } from "next/server";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { addQrScan } from "@/lib/owner-scans";
import { findOwnerTable } from "@/lib/owner-tables";
import { checkRateLimit, clientKeyFromRequest, rateLimitedJson } from "@/lib/hotel-rate-limit";

export async function POST(request: Request) {
  let body: { slug?: string; table?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = body.slug?.trim().toLowerCase() || "";
  const table = body.table?.trim() || "";
  if (!getDemoRestaurant(slug) || !findOwnerTable(slug, table)) {
    return NextResponse.json({ ok: false, error: "This QR code couldn't be recognized. Please scan again." }, { status: 400 });
  }

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`qr-scan:${ip}:${slug}:${table}`, 20, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  addQrScan(slug, table);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
