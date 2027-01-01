import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { maskEmail } from "@/lib/demo-hotel";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { findHotelBillById, listHotelBillHistory } from "@/lib/hotel-bill-history";
import { listHotelOpenBills } from "@/lib/hotel-bills-open";
import { isValidBillEmail, renderArchivedBillDocuments } from "@/lib/hotel-bill-send";
import { renderGuestBillDocuments } from "@/lib/hotel-guest-bill";
import { sendHotelBillEmail } from "@/lib/hotel-mail";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseHotelOwner,
} from "@/lib/staff-auth";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

export async function GET(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) {
    return NextResponse.json({ ok: false, error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  if (!staffCanUseHotelOwner(session)) {
    return NextResponse.json({ ok: false, error: "You don't have permission to access the hotel dashboard." }, { status: 403 });
  }
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  const format = (url.searchParams.get("format") || "json").trim().toLowerCase();
  if (format === "pdf") {
    const billId = (url.searchParams.get("billId") || "").trim();
    const token = (url.searchParams.get("token") || "").trim();
    if (billId) {
      const record = findHotelBillById(slug, billId);
      if (!record) return NextResponse.json({ ok: false, error: "This bill could not be found." }, { status: 404 });
      const docs = renderArchivedBillDocuments(slug, record);
      const safeName = docs.pdf.filename.replace(/["\\\r\n]/g, "_");
      return new NextResponse(new Uint8Array(docs.pdf.content), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${safeName}"`,
          "Cache-Control": "no-store",
        },
      });
    }
    if (token) {
      const docs = renderGuestBillDocuments(slug, token);
      if (!docs) return NextResponse.json({ ok: false, error: "Room not found." }, { status: 404 });
      const safeName = docs.pdf.filename.replace(/["\\\r\n]/g, "_");
      return new NextResponse(new Uint8Array(docs.pdf.content), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${safeName}"`,
          "Cache-Control": "no-store",
        },
      });
    }
    return NextResponse.json({ ok: false, error: "Please choose a bill or room." }, { status: 400 });
  }
  const query = url.searchParams.get("q") || "";
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";
  const includeOpen = url.searchParams.get("includeOpen") === "1";
  const bills = listHotelBillHistory(slug, { query, from, to, limit: 500 });
  const payload = includeOpen
    ? { ok: true, bills, openBills: listHotelOpenBills(slug) }
    : { ok: true, bills };
  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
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
  if (!staffCanUseHotelOwner(session)) {
    return NextResponse.json({ ok: false, error: "You don't have permission to send bills." }, { status: 403 });
  }
  if (!assertStaffCsrf(session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; billId?: string; token?: string; toEmail?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || session.slug).toLowerCase();
  if (!staffCanUseHotelSlug(session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account." }, { status: 403 });
  }
  const overrideRaw = (body.toEmail || "").trim().toLowerCase();
  if (overrideRaw && !isValidBillEmail(overrideRaw)) {
    return NextResponse.json({ ok: false, error: "Please enter a valid email address." }, { status: 400 });
  }

  const billId = (body.billId || "").trim();
  const token = (body.token || "").trim();

  if (billId) {
    const record = findHotelBillById(slug, billId);
    if (!record) {
      return NextResponse.json({ ok: false, error: "This bill could not be found." }, { status: 404 });
    }
    const to = overrideRaw || (record.guestEmail || "").trim().toLowerCase();
    if (!isValidBillEmail(to)) {
      return NextResponse.json({ ok: false, error: "No valid email on this bill. Please enter the guest email." }, { status: 400 });
    }
    const docs = renderArchivedBillDocuments(slug, record, to);
    const mail = await sendHotelBillEmail({
      to: docs.to,
      hotelName: docs.hotelName,
      roomLabel: docs.roomLabel,
      billId: docs.billId,
      text: docs.text,
      html: docs.html,
      emailHtml: docs.emailHtml,
      pdf: docs.pdf,
    });
    recordHotelAudit({
      slug,
      actorEmail: session.email,
      actorRole: session.role,
      action: "folio.send_bill",
      summary: `${docs.roomLabel}: archived bill ${docs.billId} emailed to ${maskEmail(to)}${mail.sent ? "" : " (not mailed)"}`,
      meta: { billId: docs.billId, mailed: mail.sent },
    });
    return NextResponse.json(
      { ok: true, mailed: mail.sent, emailedTo: maskEmail(to), reason: mail.sent ? undefined : "missing_gmail_env" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!token) {
    return NextResponse.json({ ok: false, error: "Please choose a bill or room to send." }, { status: 400 });
  }
  const docs = renderGuestBillDocuments(slug, token);
  if (!docs) {
    return NextResponse.json({ ok: false, error: "Room not found." }, { status: 404 });
  }
  const to = overrideRaw || (docs.payload.guest.email || "").trim().toLowerCase();
  if (!isValidBillEmail(to)) {
    return NextResponse.json({ ok: false, error: "Please enter a valid guest email address." }, { status: 400 });
  }
  const mail = await sendHotelBillEmail({
    to,
    hotelName: docs.payload.hotel.name,
    roomLabel: docs.payload.room.roomLabel,
    billId: docs.payload.folio.billId,
    text: docs.text,
    html: docs.html,
    emailHtml: docs.emailHtml,
    pdf: docs.pdf,
  });
  recordHotelAudit({
    slug,
    actorEmail: session.email,
    actorRole: session.role,
    action: "folio.send_bill",
    summary: `${docs.payload.room.roomLabel}: bill emailed to ${maskEmail(to)}${mail.sent ? "" : " (not mailed)"}`,
    meta: { token, billId: docs.payload.folio.billId || "", mailed: mail.sent },
  });
  return NextResponse.json(
    { ok: true, mailed: mail.sent, emailedTo: maskEmail(to), reason: mail.sent ? undefined : "missing_gmail_env" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
