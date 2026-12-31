import { NextResponse } from "next/server";
import { csrfOk, ownerSlugOrError, requireOwnerApi } from "@/lib/owner-api";
import { assertSameOrigin, sameOriginFailedJson } from "@/lib/staff-guard";
import {
  buildDayClose,
  closeServiceRequest,
  listDayCloses,
  listFeedback,
  listRestaurantAudit,
  listServiceRequests,
  recordRestaurantAudit,
  saveDayClose,
} from "@/lib/restaurant-ops";

export async function GET(request: Request) {
  const auth = await requireOwnerApi(request);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const slug = ownerSlugOrError(auth.session.slug, url.searchParams.get("slug"));
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  return NextResponse.json(
    {
      ok: true,
      requests: listServiceRequests(slug).filter((row) => row.status === "open"),
      feedback: listFeedback(slug).slice(0, 40),
      audit: listRestaurantAudit(slug),
      closes: listDayCloses(slug).slice(0, 7),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireOwnerApi(request);
  if (!auth.ok) return auth.response;
  if (!csrfOk(auth.session, request)) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  let body: { slug?: string; action?: string; id?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = ownerSlugOrError(auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });

  if (body.action === "close_request") {
    const closed = closeServiceRequest(slug, body.id?.trim() || "", auth.session.email);
    if (!closed) return NextResponse.json({ ok: false, error: "This request couldn't be found. Please refresh the page." }, { status: 404 });
    recordRestaurantAudit(slug, auth.session.email, "close_request", `${closed.kind} · ${closed.tableLabel}`);
    return NextResponse.json({ ok: true, request: closed }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.action === "day_close") {
    const close = saveDayClose(buildDayClose(slug, auth.session.email));
    recordRestaurantAudit(slug, auth.session.email, "day_close", `Paid ₹${close.paidTotal}`);
    return NextResponse.json({ ok: true, close }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json({ ok: false, error: "We couldn't complete this action. Please refresh the page and try again." }, { status: 400 });
}
