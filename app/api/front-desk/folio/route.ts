import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { maskEmail, maskGuestName } from "@/lib/demo-hotel";
import {
  addRoomFolioExtra,
  readRoomFolioFields,
  removeRoomFolioExtra,
  setRoomFolioAdvance,
  setRoomNightlyRate,
  settleRoomFolio,
} from "@/lib/hotel-folio-ops";
import { getDemoHotel } from "@/lib/hotel-store";
import { recordHotelAudit } from "@/lib/hotel-audit";
import { staffCanUseHotelSlug } from "@/lib/hotel-staff-access";
import {
  buildStayFolio,
  nightlyRateForType,
  parseFolioPayMethod,
  toPublicFolio,
} from "@/lib/hotel-folio";
import { getStayPhase } from "@/lib/hotel-stay";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanEditHotelBill,
  staffCanSettleHotelBill,
  staffCanUseFrontDesk,
} from "@/lib/staff-auth";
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

function folioForToken(slug: string, token: string) {
  const fields = readRoomFolioFields(slug, token);
  const hotel = getDemoHotel(slug, token);
  if (!fields || !hotel) return null;
  const nightlyRate =
    fields.nightlyRate > 0 ? fields.nightlyRate : nightlyRateForType(hotel.roomType, slug);
  const folio = buildStayFolio(slug, token, {
    nightlyRate,
    advance: fields.advance,
    extras: fields.extras,
    settledAt: fields.settledAt,
    settledMethod: parseFolioPayMethod(fields.settledMethod),
    billId: fields.billId,
  });
  if (!folio) return null;
  const stayPhase = getStayPhase(hotel);
  const publicFolio = toPublicFolio(folio, {
    guestNameMasked: maskGuestName(hotel.guestName),
    guestEmailMasked: maskEmail(hotel.guestEmail),
  });
  const lastBill = fields.lastBill;
  const displayFolio =
    stayPhase !== "active" && lastBill && typeof lastBill === "object"
      ? ({ ...lastBill } as typeof publicFolio)
      : publicFolio;
  return {
    folio: displayFolio,
    stayPhase,
    lastBill,
    roomLabel: hotel.roomLabel,
  };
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
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!token) {
    return NextResponse.json({ ok: false, error: "Please select a room and try again." }, { status: 400 });
  }
  const payload = folioForToken(slug, token);
  if (!payload) {
    return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
  }
  return NextResponse.json(
    {
      ok: true,
      folio: payload.folio,
      stayPhase: payload.stayPhase,
      lastBill: payload.lastBill,
      permissions: {
        canEditBill: staffCanEditHotelBill(auth.session),
        canSettleBill: staffCanSettleHotelBill(auth.session),
      },
    },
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

  let body: {
    slug?: string;
    token?: string;
    action?: string;
    nightlyRate?: number;
    advance?: number;
    label?: string;
    amount?: number;
    extraId?: string;
    method?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  const token = body.token?.trim() || "";
  const action = (body.action || "").trim();
  if (!staffCanUseHotelSlug(auth.session, slug)) {
    return NextResponse.json({ ok: false, error: "This property is not available in your account. Please select your hotel again." }, { status: 403 });
  }
  if (!token) {
    return NextResponse.json({ ok: false, error: "Please select a room and try again." }, { status: 400 });
  }

  const editActions = new Set(["set_rate", "set_advance", "add_extra", "remove_extra"]);
  if (editActions.has(action) && !staffCanEditHotelBill(auth.session)) {
    return NextResponse.json(
      { ok: false, error: "Only hotel owner can edit bill lines / rate / advance." },
      { status: 403 },
    );
  }
  if (action === "settle" && !staffCanSettleHotelBill(auth.session)) {
    return NextResponse.json({ ok: false, error: "Not allowed to settle bills." }, { status: 403 });
  }

  const before = folioForToken(slug, token);
  if (!before) {
    return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
  }

  if (action === "set_rate") {
    const result = setRoomNightlyRate(slug, token, body.nightlyRate);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "folio.set_rate",
      summary: `${before.roomLabel}: nightly rate → ₹${result.nightlyRate}`,
      meta: { token, nightlyRate: result.nightlyRate },
    });
  } else if (action === "set_advance") {
    const result = setRoomFolioAdvance(slug, token, body.advance);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "folio.set_advance",
      summary: `${before.roomLabel}: advance → ₹${result.advance}`,
      meta: { token, advance: result.advance },
    });
  } else if (action === "add_extra") {
    const result = addRoomFolioExtra(slug, token, {
      label: body.label,
      amount: body.amount,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "folio.add_extra",
      summary: `${before.roomLabel}: extra ${result.extra.label} ₹${result.extra.amount}`,
      meta: { token, extraId: result.extra.id },
    });
  } else if (action === "remove_extra") {
    const result = removeRoomFolioExtra(slug, token, body.extraId || "");
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "folio.remove_extra",
      summary: `${before.roomLabel}: removed folio extra`,
      meta: { token, extraId: body.extraId || "" },
    });
  } else if (action === "settle") {
    if (before.stayPhase !== "active") {
      return NextResponse.json(
        { ok: false, error: "Only active stays can settle a bill." },
        { status: 400 },
      );
    }
    const hotel = getDemoHotel(slug, token);
    const result = settleRoomFolio(slug, token, {
      method: body.method,
      bill: {
        ...(before.folio as unknown as Record<string, unknown>),
        guestName: hotel?.guestName || "",
        guestEmail: hotel?.guestEmail || "",
        guestPhone: hotel?.guestPhone || "",
      },
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    recordHotelAudit({
      slug,
      actorEmail: auth.session.email,
      actorRole: auth.session.role,
      action: "folio.settle",
      summary: `${before.roomLabel}: settled ${result.billId} via ${result.settledMethod}`,
      meta: { token, billId: result.billId, method: result.settledMethod },
    });
  } else {
    return NextResponse.json({ ok: false, error: "Couldn't update the stay bill. Please refresh and try again." }, { status: 400 });
  }

  const payload = folioForToken(slug, token);
  if (!payload) {
    return NextResponse.json({ ok: false, error: "This room couldn't be found. Please refresh the page." }, { status: 404 });
  }
  return NextResponse.json(
    {
      ok: true,
      action,
      folio: payload.folio,
      stayPhase: payload.stayPhase,
      lastBill: payload.lastBill,
      permissions: {
        canEditBill: staffCanEditHotelBill(auth.session),
        canSettleBill: staffCanSettleHotelBill(auth.session),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
