import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { maskEmail } from "@/lib/demo-hotel";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { getGuestBillPayload, renderGuestBillDocuments } from "@/lib/hotel-guest-bill";
import { sendHotelBillEmail } from "@/lib/hotel-mail";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseFrontDesk,
} from "@/lib/staff-auth";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireFrontDesk(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseFrontDesk(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

export async function GET(request: Request) {
  const auth = await requireFrontDesk(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Front desk access required." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  const token = url.searchParams.get("token")?.trim() || "";
  const format = (url.searchParams.get("format") || "json").trim().toLowerCase();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!token) {
    return NextResponse.json({ ok: false, error: "Please select a room and try again." }, { status: 400 });
  }

  if (format === "pdf") {
    const docs = renderGuestBillDocuments(slug, token);
    if (!docs) {
      return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
    }
    if (!docs.payload.canDownload) {
      return NextResponse.json({ ok: false, error: "No bill available to download for this room." }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "folio.download_bill",
      summary: `${docs.payload.room.roomLabel}: downloaded PDF bill`,
      meta: { token, billId: docs.payload.folio.billId || "" },
    });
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

  if (format === "html" || format === "download") {
    const docs = renderGuestBillDocuments(slug, token);
    if (!docs) {
      return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
    }
    if (!docs.payload.canDownload) {
      return NextResponse.json(
        { ok: false, error: "No bill available to download for this room." },
        { status: 400 },
      );
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "folio.download_bill",
      summary: `${docs.payload.room.roomLabel}: downloaded bill`,
      meta: { token, billId: docs.payload.folio.billId || "" },
    });
    const safeName = docs.filename.replace(/["\\\r\n]/g, "_");
    return new NextResponse(docs.html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const payload = getGuestBillPayload(slug, token);
  if (!payload) {
    return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
  }
  return NextResponse.json(
    { ok: true, ...payload },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireFrontDesk(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: auth.status === 403 ? "Front desk access required." : "Your session has expired. Please sign in again.",
      },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: { slug?: string; token?: string; action?: string; toEmail?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  const overrideEmail = (body.toEmail || "").trim().toLowerCase();
  if (overrideEmail && (overrideEmail.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(overrideEmail))) {
    return NextResponse.json({ ok: false, error: "Please enter a valid email address." }, { status: 400 });
  }
  const action = (body.action || "send").trim();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!token) {
    return NextResponse.json({ ok: false, error: "Please select a room and try again." }, { status: 400 });
  }
  if (action !== "send") {
    return NextResponse.json({ ok: false, error: "We couldn't complete this action. Please refresh the page and try again." }, { status: 400 });
  }

  const docs = renderGuestBillDocuments(slug, token);
  if (!docs) {
    return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
  }
  if (!overrideEmail && !docs.payload.canSend) {
    return NextResponse.json(
      { ok: false, error: docs.payload.sendBlockedReason || "Cannot send bill." },
      { status: 400 },
    );
  }
  const targetEmail = overrideEmail || docs.payload.guest.email;

  const mail = await sendHotelBillEmail({
    to: targetEmail,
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
    actorEmail: auth.session.email,
    actorRole: auth.session.role,
    action: "folio.send_bill",
    summary: `${docs.payload.room.roomLabel}: bill emailed to ${maskEmail(targetEmail)}${
      mail.sent ? "" : " (demo / not mailed)"
    }`,
    meta: {
      token,
      billId: docs.payload.folio.billId || "",
      mailed: mail.sent,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      mailed: mail.sent,
      emailedTo: maskEmail(targetEmail),
      reason: mail.sent ? undefined : "missing_gmail_env",
      demoText: mail.sent ? undefined : docs.text,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
