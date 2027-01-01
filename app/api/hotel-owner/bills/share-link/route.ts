import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createBillPdfShareUrl } from "@/lib/hotel-bill-link";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseFrontDesk,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

function resolveOrigin(request: Request) {
  const fwdHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const fwdProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (fwdHost) return `${fwdProto || "https"}://${fwdHost}`;
  const url = new URL(request.url);
  return url.origin;
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) {
    return NextResponse.json({ ok: false, error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  if (!staffCanUseFrontDesk(session)) {
    return NextResponse.json({ ok: false, error: "Front desk access required." }, { status: 403 });
  }
  if (!assertStaffCsrf(session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "Please refresh the page and try again." }, { status: 403 });
  }

  let body: { slug?: string; billId?: string; token?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account." }, { status: 403 });
  }
  const billId = (body.billId || "").trim();
  const token = (body.token || "").trim();
  if (!billId && !token) {
    return NextResponse.json({ ok: false, error: "Select a bill or room first." }, { status: 400 });
  }

  const pdfUrl = createBillPdfShareUrl(resolveOrigin(request), { slug, billId, token });
  if (!pdfUrl) {
    return NextResponse.json({ ok: false, error: "Could not create PDF link." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, pdfUrl }, { headers: { "Cache-Control": "no-store" } });
}
