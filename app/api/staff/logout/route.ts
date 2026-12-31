import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  assertStaffCsrf,
  csrfCookieOptions,
  destroyStaffSession,
  getStaffCsrfCookieName,
  getStaffSessionCookieName,
  readStaffSession,
  sessionCookieOptions,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const jar = await cookies();
  const sealed = jar.get(getStaffSessionCookieName())?.value;
  const meta = staffClientMeta(request);
  const session = readStaffSession(sealed, {
    ip: meta.ip,
    userAgent: meta.userAgent,
    touch: false,
  });
  if (session && !assertStaffCsrf(session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  destroyStaffSession(sealed);

  const response = NextResponse.json({ ok: true });
  response.cookies.set(getStaffSessionCookieName(), "", { ...sessionCookieOptions(0), maxAge: 0 });
  response.cookies.set(getStaffCsrfCookieName(), "", { ...csrfCookieOptions(0), maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
