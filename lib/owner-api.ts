import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseOwner,
  staffCanUseReception,
  type StaffSession,
} from "@/lib/staff-auth";
import { assertSameOrigin, readCsrfHeader, sameOriginFailedJson, staffClientMeta } from "@/lib/staff-guard";

export async function requireOwnerApi(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 }) };
  }
  if (!staffCanUseOwner(session)) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Owner access required." }, { status: 403 }) };
  }
  return { ok: true as const, session };
}

export async function requireReceptionApi(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 }) };
  }
  if (!staffCanUseReception(session)) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Reception access required." }, { status: 403 }) };
  }
  return { ok: true as const, session };
}

export function ownerWriteGuard(request: Request, csrf: string, sessionCsrfOk: boolean) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();
  if (!sessionCsrfOk || !csrf) {
    return NextResponse.json(
      { ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." },
      { status: 403 },
    );
  }
  return null;
}

export function csrfOk(session: StaffSession, request: Request) {
  return assertStaffCsrf(session, readCsrfHeader(request));
}

export function ownerSlugOrError(sessionSlug: string, raw?: string | null) {
  const slug = (raw?.trim() || sessionSlug).toLowerCase();
  if (slug !== sessionSlug || !getDemoRestaurant(slug)) return null;
  return slug;
}
