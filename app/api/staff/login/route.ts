import { NextResponse } from "next/server";
import { validateLogin } from "@/lib/auth-validate";
import {
  createStaffSession,
  csrfCookieOptions,
  getStaffCsrfCookieName,
  getStaffSessionCookieName,
  sessionCookieOptions,
  STAFF_SESSION_COOKIE_MAX_AGE_SEC,
  staffAuthReady,
  verifyStaffLogin,
} from "@/lib/staff-auth";
import { ensureDefaultHotelStaff } from "@/lib/hotel-staff-admin";
import {
  assertSameOrigin,
  clearLoginFailures,
  isLoginLocked,
  lockedJson,
  loginDelayPad,
  clearLoginRateLimit,
  loginRateLimited,
  recordLoginAttempt,
  registerLoginFailure,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

export async function POST(request: Request) {
  const started = Date.now();
  if (!assertSameOrigin(request)) {
    await loginDelayPad(started);
    return sameOriginFailedJson();
  }
  if (!staffAuthReady()) {
    await loginDelayPad(started);
    return NextResponse.json(
      { ok: false, error: "Login service is temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }

  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    await loginDelayPad(started);
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const checked = validateLogin(
    typeof body.email === "string" ? body.email : "",
    typeof body.password === "string" ? body.password : "",
  );
  if (!checked.ok) {
    await loginDelayPad(started);
    return NextResponse.json({ ok: false, error: checked.error, fields: checked.fields }, { status: 400 });
  }
  const email = checked.email;
  const password = checked.password;
  const meta = staffClientMeta(request);

  if (isLoginLocked(email, meta.ip)) {
    await loginDelayPad(started);
    return lockedJson();
  }
  const limited = loginRateLimited(request, email);
  if (limited) {
    await loginDelayPad(started);
    return limited;
  }

  ensureDefaultHotelStaff();
  const user = await verifyStaffLogin(email, password);
  if (!user) {
    recordLoginAttempt(request, email);
    registerLoginFailure(email, meta.ip);
    await loginDelayPad(started);
    return NextResponse.json({ ok: false, error: "Incorrect email or password. Please try again." }, { status: 401 });
  }

  clearLoginRateLimit(email);
  clearLoginFailures(email, meta.ip);
  const { session, sealedId } = createStaffSession(user, meta);
  await loginDelayPad(started);

  const response = NextResponse.json({
    ok: true,
    user: {
      email: user.email,
      role: user.role,
      slug: user.slug,
      name: user.name,
      venue: user.venue,
    },
  });
  response.cookies.set(getStaffSessionCookieName(), sealedId, sessionCookieOptions(STAFF_SESSION_COOKIE_MAX_AGE_SEC));
  response.cookies.set(getStaffCsrfCookieName(), session.csrf, csrfCookieOptions(STAFF_SESSION_COOKIE_MAX_AGE_SEC));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
