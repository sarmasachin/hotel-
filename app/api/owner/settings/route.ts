import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { isValidUpiId, setOwnerSettings } from "@/lib/owner-settings";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseOwner,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireOwner(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseOwner(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

function settingsPayload(slug: string) {
  const restaurant = getDemoRestaurant(slug);
  if (!restaurant) return null;
  return {
    slug,
    name: restaurant.name,
    upiId: restaurant.upiId,
    open: restaurant.open,
  };
}

export async function GET(request: Request) {
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Sign in required." },
      { status: auth.status },
    );
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong restaurant." }, { status: 403 });
  }
  const settings = settingsPayload(slug);
  if (!settings) {
    return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, settings }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const auth = await requireOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Owner access required." : "Sign in required." },
      { status: auth.status },
    );
  }
  if (!assertStaffCsrf(auth.session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "Invalid CSRF token." }, { status: 403 });
  }

  let body: { slug?: string; name?: string; upiId?: string; open?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || auth.session.slug).toLowerCase();
  if (slug !== auth.session.slug) {
    return NextResponse.json({ ok: false, error: "Wrong restaurant." }, { status: 403 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
  }

  const hasName = typeof body.name === "string";
  const hasUpi = typeof body.upiId === "string";
  const hasOpen = typeof body.open === "boolean";
  if (!hasName && !hasUpi && !hasOpen) {
    return NextResponse.json({ ok: false, error: "Nothing to update." }, { status: 400 });
  }

  if (hasName) {
    const name = body.name!.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 60) {
      return NextResponse.json({ ok: false, error: "Name must be 2–60 characters." }, { status: 400 });
    }
  }
  if (hasUpi && !isValidUpiId(body.upiId!)) {
    return NextResponse.json(
      { ok: false, error: "Enter a valid UPI ID (example@upi)." },
      { status: 400 },
    );
  }

  setOwnerSettings(slug, {
    name: hasName ? body.name : undefined,
    upiId: hasUpi ? body.upiId : undefined,
    open: hasOpen ? body.open : undefined,
  });

  const settings = settingsPayload(slug);
  return NextResponse.json({ ok: true, settings }, { headers: { "Cache-Control": "no-store" } });
}
