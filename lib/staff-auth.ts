import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import {
  hashSecretMaterial,
  normalizeVenue,
  sessionSecret,
  type StaffSession,
  type StaffUser,
} from "@/lib/staff-credentials";
import {
  loadStaffSessionMap,
  markStaffSessionDeleted,
  saveStaffSessionMap,
  staffSessionRevision,
} from "@/lib/staff-session-store";

export type {
  StaffCredentialRecord,
  StaffRole,
  StaffSession,
  StaffUser,
  StaffVenue,
} from "@/lib/staff-credentials";
export {
  generateStaffPassword,
  sealStaffPassword,
  readStaffCredentialsFile,
  refreshStaffAuthCache,
  staffAuthReady,
  staffCredentialsFileHint,
  staffHomeSlugForEmail,
  verifyStaffLogin,
  writeStaffCredentialsFile,
} from "@/lib/staff-credentials";

const SESSION_COOKIE = "rqm_staff_sid";
const CSRF_COOKIE = "rqm_staff_csrf";
export const STAFF_SESSION_COOKIE_MAX_AGE_SEC = 7 * 24 * 60 * 60;
const ABSOLUTE_TTL_MS = STAFF_SESSION_COOKIE_MAX_AGE_SEC * 1000;
const IDLE_TTL_MS = 24 * 60 * 60 * 1000;
const TOUCH_INTERVAL_MS = 2 * 60 * 1000;
const MAX_SESSIONS_PER_EMAIL = 5;

const globalStore = globalThis as typeof globalThis & {
  __rqmStaffSessions?: Map<string, StaffSession>;
  __rqmStaffSessionRev?: string;
  __rqmStaffSessionDirty?: boolean;
};

function sessions() {
  const rev = staffSessionRevision();
  if (!globalStore.__rqmStaffSessions || (!globalStore.__rqmStaffSessionDirty && globalStore.__rqmStaffSessionRev !== rev)) {
    globalStore.__rqmStaffSessions = loadStaffSessionMap();
    globalStore.__rqmStaffSessionRev = rev;
    globalStore.__rqmStaffSessionDirty = false;
  }
  return globalStore.__rqmStaffSessions;
}

function dropSession(id: string) {
  sessions().delete(id);
  markStaffSessionDeleted(id);
  globalStore.__rqmStaffSessionDirty = true;
}

function persistSessions() {
  saveStaffSessionMap(sessions());
  globalStore.__rqmStaffSessionRev = staffSessionRevision();
  globalStore.__rqmStaffSessionDirty = false;
}

function sealSessionId(id: string) {
  const mac = createHmac("sha256", sessionSecret()).update(`sid:${id}`).digest("base64url");
  return `${id}.${mac}`;
}

function openSessionId(sealed: string | undefined | null) {
  if (!sealed) return null;
  const parts = sealed.split(".");
  if (parts.length !== 2) return null;
  const [id, mac] = parts;
  if (!id || !mac || id.length < 32) return null;
  const expected = createHmac("sha256", sessionSecret()).update(`sid:${id}`).digest("base64url");
  try {
    const left = Buffer.from(mac);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  } catch {
    return null;
  }
  return id;
}

export function getStaffSessionCookieName() {
  return SESSION_COOKIE;
}

export function getStaffCsrfCookieName() {
  return CSRF_COOKIE;
}

export function destroyStaffSessionsForEmail(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  for (const [id, session] of sessions()) {
    if (session.email === email) dropSession(id);
  }
  persistSessions();
}

export function createStaffSession(
  user: StaffUser,
  meta: { ip: string; userAgent: string },
) {
  // Allow up to MAX_SESSIONS_PER_EMAIL concurrent devices (phone + laptop); drop oldest beyond limit.
  const sameEmail = [...sessions().values()]
    .filter((entry) => entry.email === user.email)
    .sort((a, b) => b.createdAt - a.createdAt);
  for (const old of sameEmail.slice(MAX_SESSIONS_PER_EMAIL - 1)) {
    dropSession(old.id);
  }
  const now = Date.now();
  const id = randomBytes(32).toString("hex");
  const csrf = randomBytes(32).toString("base64url");
  const session: StaffSession = {
    id,
    email: user.email,
    role: user.role,
    slug: user.slug,
    name: user.name,
    venue: normalizeVenue(user.venue),
    csrf,
    createdAt: now,
    lastSeenAt: now,
    absoluteExpiresAt: now + ABSOLUTE_TTL_MS,
    idleExpiresAt: now + IDLE_TTL_MS,
    ipHash: hashSecretMaterial(meta.ip || "unknown"),
    uaHash: hashSecretMaterial(meta.userAgent || "unknown"),
  };
  sessions().set(id, session);
  globalStore.__rqmStaffSessionDirty = true;
  persistSessions();
  return { session, sealedId: sealSessionId(id) };
}

export function readStaffSession(
  sealed: string | undefined | null,
  meta?: { ip?: string; userAgent?: string; touch?: boolean },
): StaffSession | null {
  const id = openSessionId(sealed);
  if (!id) return null;
  const session = sessions().get(id);
  if (!session) return null;
  const now = Date.now();
  if (session.absoluteExpiresAt <= now || session.idleExpiresAt <= now) {
    dropSession(id);
    persistSessions();
    return null;
  }
  // Record ipHash/uaHash for audit; do not kill valid HttpOnly+CSRF sessions on mobile IP/UA hops.
  if (meta?.touch !== false && now - session.lastSeenAt >= TOUCH_INTERVAL_MS) {
    session.lastSeenAt = now;
    session.idleExpiresAt = Math.min(session.absoluteExpiresAt, now + IDLE_TTL_MS);
    sessions().set(id, session);
    globalStore.__rqmStaffSessionDirty = true;
    persistSessions();
  }
  return session;
}

export function setStaffSessionSlug(sealed: string | undefined | null, slug: string) {
  const session = readStaffSession(sealed);
  const next = slug.trim().toLowerCase();
  if (!session || !next) return null;
  session.slug = next;
  sessions().set(session.id, session);
  globalStore.__rqmStaffSessionDirty = true;
  persistSessions();
  return session;
}

export function destroyStaffSession(sealed: string | undefined | null) {
  const id = openSessionId(sealed);
  if (!id) return;
  dropSession(id);
  persistSessions();
}

export function staffCanUseKitchen(session: StaffSession) {
  if (normalizeVenue(session.venue) !== "restaurant") return false;
  return session.role === "kitchen" || session.role === "owner" || session.role === "reception";
}

export function staffCanUseReception(session: StaffSession) {
  if (normalizeVenue(session.venue) !== "restaurant") return false;
  return session.role === "reception" || session.role === "owner";
}

export function staffCanUseOwner(session: StaffSession) {
  return normalizeVenue(session.venue) === "restaurant" && session.role === "owner";
}

export function staffCanUseWaiter(session: StaffSession) {
  if (normalizeVenue(session.venue) !== "restaurant") return false;
  return session.role === "waiter" || session.role === "owner";
}

export function staffCanUseHotelOwner(session: StaffSession) {
  return normalizeVenue(session.venue) === "hotel" && session.role === "owner";
}

/** Point 6 — desk can collect/settle; only owner edits rate/advance/extras. */
export function staffCanEditHotelBill(session: StaffSession) {
  return staffCanUseHotelOwner(session);
}

export function staffCanSettleHotelBill(session: StaffSession) {
  return staffCanUseFrontDesk(session);
}

export function staffCanUseFrontDesk(session: StaffSession) {
  if (normalizeVenue(session.venue) !== "hotel") return false;
  return session.role === "reception" || session.role === "owner";
}

export function staffCanUseRoomService(session: StaffSession) {
  if (normalizeVenue(session.venue) !== "hotel") return false;
  return session.role === "kitchen" || session.role === "owner" || session.role === "reception";
}

export function staffCanUseHousekeeping(session: StaffSession) {
  if (normalizeVenue(session.venue) !== "hotel") return false;
  return session.role === "housekeeping" || session.role === "owner";
}

export function assertStaffCsrf(session: StaffSession, token: string | null | undefined) {
  if (!token || token.length < 16) return false;
  try {
    const left = Buffer.from(token);
    const right = Buffer.from(session.csrf);
    if (left.length !== right.length) return false;
    return timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

export function sessionCookieOptions(maxAgeSec: number) {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSec,
  };
}

export function csrfCookieOptions(maxAgeSec: number) {
  return {
    httpOnly: false,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSec,
  };
}
