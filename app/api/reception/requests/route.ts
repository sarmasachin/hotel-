import { NextResponse } from "next/server";
import { csrfOk, ownerSlugOrError, requireReceptionApi } from "@/lib/owner-api";
import { closeServiceRequest, listServiceRequests } from "@/lib/restaurant-ops";
import { assertSameOrigin, sameOriginFailedJson } from "@/lib/staff-guard";

export async function GET(request: Request) {
  const auth = await requireReceptionApi(request);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const slug = ownerSlugOrError(auth.session.slug, url.searchParams.get("slug"));
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  return NextResponse.json(
    { ok: true, requests: listServiceRequests(slug).filter((row) => row.status === "open") },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  const auth = await requireReceptionApi(request);
  if (!auth.ok) return auth.response;
  if (!csrfOk(auth.session, request)) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }
  let body: { slug?: string; id?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }
  const slug = ownerSlugOrError(auth.session.slug, body.slug);
  if (!slug) return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  const closed = closeServiceRequest(slug, body.id?.trim() || "", auth.session.email);
  if (!closed) return NextResponse.json({ ok: false, error: "This request couldn't be found. Please refresh the page." }, { status: 404 });
  return NextResponse.json({ ok: true, request: closed }, { headers: { "Cache-Control": "no-store" } });
}
