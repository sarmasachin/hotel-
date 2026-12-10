import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";

export type StaffRole = "kitchen" | "reception" | "owner";
export type StaffVenue = "restaurant" | "hotel";

export type StaffUser = {
  email: string;
  role: StaffRole;
  slug: string;
  name: string;
  venue: StaffVenue;
  disabled?: boolean;
};

type StaffAccount = StaffUser & {
  salt: string;
  hash: string;
  disabled: boolean;
};

export type StaffSession = {
  id: string;
  email: string;
  role: StaffRole;
  slug: string;
  name: string;
  venue: StaffVenue;
  csrf: string;
  createdAt: number;
  lastSeenAt: number;
  absoluteExpiresAt: number;
  idleExpiresAt: number;
  ipHash: string;
  uaHash: string;
};

export type StaffCredentialRecord = StaffUser & {
  password: string;
  disabled?: boolean;
};

type CredentialFile = {
  secret: string;
  accounts: StaffCredentialRecord[];
};

function normalizeVenue(value: unknown): StaffVenue {
  return value === "hotel" ? "hotel" : "restaurant";
}

const SESSION_COOKIE = "rqm_staff_sid";
const CSRF_COOKIE = "rqm_staff_csrf";
const ABSOLUTE_TTL_MS = 2 * 60 * 60 * 1000;
const IDLE_TTL_MS = 30 * 60 * 1000;
const SCRYPT_KEYLEN = 64;

const globalStore = globalThis as typeof globalThis & {
  __rqmStaffSessions?: Map<string, StaffSession>;
  __rqmStaffAccounts?: StaffAccount[];
  __rqmStaffSecret?: string;
};

function sessions() {
  if (!globalStore.__rqmStaffSessions) globalStore.__rqmStaffSessions = new Map();
  return globalStore.__rqmStaffSessions;
}

function dataDir() {
  return path.join(process.cwd(), ".data");
}

function credentialsPath() {
  return path.join(dataDir(), "staff-credentials.json");
}

function hashSecretMaterial(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function scryptHash(password: string, saltHex: string) {
  return scryptSync(password, Buffer.from(saltHex, "hex"), SCRYPT_KEYLEN).toString("hex");
}

function safeEqualHex(a: string, b: string) {
  try {
    const left = Buffer.from(a, "hex");
    const right = Buffer.from(b, "hex");
    if (left.length !== right.length || left.length === 0) return false;
    return timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

function randomPassword() {
  return randomBytes(18).toString("base64url");
}

function hashAccounts(entries: StaffCredentialRecord[]): StaffAccount[] {
  return entries.map((entry) => {
    const salt = randomBytes(16).toString("hex");
    return {
      email: entry.email.toLowerCase(),
      role: entry.role,
      slug: entry.slug,
      name: entry.name,
      venue: normalizeVenue(entry.venue),
      disabled: entry.disabled === true,
      salt,
      hash: scryptHash(entry.password, salt),
    };
  });
}

function defaultDevAccounts(env: {
  kitchen?: string;
  reception?: string;
  owner?: string;
  hotelOwner?: string;
  hotelReception?: string;
  hotelKitchen?: string;
}): Array<StaffUser & { password: string }> {
  return [
    {
      email: "kitchen@annapurna.demo",
      role: "kitchen",
      slug: "annapurna",
      name: "Annapurna kitchen",
      venue: "restaurant",
      password: env.kitchen || randomPassword(),
    },
    {
      email: "reception@annapurna.demo",
      role: "reception",
      slug: "annapurna",
      name: "Annapurna reception",
      venue: "restaurant",
      password: env.reception || randomPassword(),
    },
    {
      email: "owner@annapurna.demo",
      role: "owner",
      slug: "annapurna",
      name: "Annapurna owner",
      venue: "restaurant",
      password: env.owner || randomPassword(),
    },
    {
      email: "owner@himalayan-roost.demo",
      role: "owner",
      slug: "himalayan-roost",
      name: "Himalayan Roost owner",
      venue: "hotel",
      password: env.hotelOwner || randomPassword(),
    },
    {
      email: "reception@himalayan-roost.demo",
      role: "reception",
      slug: "himalayan-roost",
      name: "Himalayan Roost front desk",
      venue: "hotel",
      password: env.hotelReception || randomPassword(),
    },
    {
      email: "kitchen@himalayan-roost.demo",
      role: "kitchen",
      slug: "himalayan-roost",
      name: "Himalayan Roost room service",
      venue: "hotel",
      password: env.hotelKitchen || randomPassword(),
    },
  ];
}

function migrateCredentialAccounts(
  accounts: Array<Partial<StaffUser> & { password: string; disabled?: boolean }>,
  env?: { hotelOwner?: string; hotelReception?: string; hotelKitchen?: string },
): StaffCredentialRecord[] {
  const normalized: StaffCredentialRecord[] = accounts.map((entry) => ({
    email: String(entry.email || "").toLowerCase(),
    role: entry.role as StaffRole,
    slug: String(entry.slug || ""),
    name: String(entry.name || entry.role || "Staff"),
    venue: normalizeVenue(entry.venue),
    password: entry.password,
    disabled: entry.disabled === true,
  }));
  const hasHotelOwner = normalized.some(
    (entry) => entry.venue === "hotel" && entry.role === "owner" && entry.slug === "himalayan-roost",
  );
  if (!hasHotelOwner) {
    normalized.push({
      email: "owner@himalayan-roost.demo",
      role: "owner",
      slug: "himalayan-roost",
      name: "Himalayan Roost owner",
      venue: "hotel",
      password: env?.hotelOwner || randomPassword(),
    });
  }
  const hasHotelReception = normalized.some(
    (entry) =>
      entry.venue === "hotel" && entry.role === "reception" && entry.slug === "himalayan-roost",
  );
  if (!hasHotelReception) {
    normalized.push({
      email: "reception@himalayan-roost.demo",
      role: "reception",
      slug: "himalayan-roost",
      name: "Himalayan Roost front desk",
      venue: "hotel",
      password: env?.hotelReception || randomPassword(),
    });
  }
  const hasHotelKitchen = normalized.some(
    (entry) => entry.venue === "hotel" && entry.role === "kitchen" && entry.slug === "himalayan-roost",
  );
  if (!hasHotelKitchen) {
    normalized.push({
      email: "kitchen@himalayan-roost.demo",
      role: "kitchen",
      slug: "himalayan-roost",
      name: "Himalayan Roost room service",
      venue: "hotel",
      password: env?.hotelKitchen || randomPassword(),
    });
  }
  return normalized;
}

function loadOrCreateCredentials(): { secret: string; accounts: StaffAccount[] } {
  if (globalStore.__rqmStaffAccounts && globalStore.__rqmStaffSecret) {
    const cached = globalStore.__rqmStaffAccounts;
    const venuesOk = cached.every((entry) => entry.venue === "restaurant" || entry.venue === "hotel");
    const hasHotelOwner = cached.some(
      (entry) => entry.venue === "hotel" && entry.role === "owner" && entry.slug === "himalayan-roost",
    );
    const hasHotelReception = cached.some(
      (entry) =>
        entry.venue === "hotel" && entry.role === "reception" && entry.slug === "himalayan-roost",
    );
    const hasHotelKitchen = cached.some(
      (entry) => entry.venue === "hotel" && entry.role === "kitchen" && entry.slug === "himalayan-roost",
    );
    if (venuesOk && hasHotelOwner && hasHotelReception && hasHotelKitchen) {
      return { secret: globalStore.__rqmStaffSecret, accounts: cached };
    }
    // Stale in-memory cache from older builds — reload from disk.
    globalStore.__rqmStaffAccounts = undefined;
  }

  const envSecret = process.env.STAFF_SESSION_SECRET?.trim();
  const envKitchen = process.env.STAFF_KITCHEN_PASSWORD?.trim();
  const envReception = process.env.STAFF_RECEPTION_PASSWORD?.trim();
  const envOwner = process.env.STAFF_OWNER_PASSWORD?.trim();
  const envHotelOwner = process.env.STAFF_HOTEL_OWNER_PASSWORD?.trim();
  const envHotelReception = process.env.STAFF_HOTEL_RECEPTION_PASSWORD?.trim();
  const envHotelKitchen = process.env.STAFF_HOTEL_KITCHEN_PASSWORD?.trim();

  let file: CredentialFile | null = null;
  if (existsSync(credentialsPath())) {
    try {
      file = JSON.parse(readFileSync(credentialsPath(), "utf8")) as CredentialFile;
    } catch {
      file = null;
    }
  }

  if (process.env.NODE_ENV === "production") {
    if (
      !envSecret ||
      !envKitchen ||
      !envReception ||
      !envOwner ||
      !envHotelOwner ||
      !envHotelReception ||
      !envHotelKitchen
    ) {
      throw new Error(
        "Staff auth requires STAFF_SESSION_SECRET and STAFF_*_PASSWORD env vars in production.",
      );
    }
    const accounts = hashAccounts(
      defaultDevAccounts({
        kitchen: envKitchen,
        reception: envReception,
        owner: envOwner,
        hotelOwner: envHotelOwner,
        hotelReception: envHotelReception,
        hotelKitchen: envHotelKitchen,
      }),
    );
    globalStore.__rqmStaffSecret = envSecret;
    globalStore.__rqmStaffAccounts = accounts;
    return { secret: envSecret, accounts };
  }

  if (!file) {
    mkdirSync(dataDir(), { recursive: true });
    file = {
      secret: envSecret || randomBytes(48).toString("hex"),
      accounts: defaultDevAccounts({
        kitchen: envKitchen,
        reception: envReception,
        owner: envOwner,
        hotelOwner: envHotelOwner,
        hotelReception: envHotelReception,
        hotelKitchen: envHotelKitchen,
      }),
    };
    // Local-only secret file. Never served over HTTP. Gitignored via .data/
    writeFileSync(credentialsPath(), `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600 });
  } else {
    const before = JSON.stringify(file.accounts);
    file.accounts = migrateCredentialAccounts(file.accounts, {
      hotelOwner: envHotelOwner,
      hotelReception: envHotelReception,
      hotelKitchen: envHotelKitchen,
    });
    if (JSON.stringify(file.accounts) !== before) {
      writeFileSync(credentialsPath(), `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600 });
    }
  }

  const secret = envSecret || file.secret;
  const accounts = hashAccounts(file.accounts);

  globalStore.__rqmStaffSecret = secret;
  globalStore.__rqmStaffAccounts = accounts;
  return { secret, accounts };
}

function sessionSecret() {
  return loadOrCreateCredentials().secret;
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

export function staffAuthReady() {
  try {
    loadOrCreateCredentials();
    return true;
  } catch {
    return false;
  }
}

export async function verifyStaffLogin(emailRaw: string, password: string): Promise<StaffUser | null> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || password.length < 8 || password.length > 200) return null;
  const { accounts } = loadOrCreateCredentials();
  const account = accounts.find((entry) => entry.email === email);
  // Dummy scrypt so missing emails take similar time.
  const salt = account?.salt || randomBytes(16).toString("hex");
  const hash = scryptHash(password, salt);
  if (!account || !safeEqualHex(account.hash, hash)) return null;
  if (account.disabled) return null;
  return {
    email: account.email,
    role: account.role,
    slug: account.slug,
    name: account.name,
    venue: normalizeVenue(account.venue),
    disabled: false,
  };
}

/** Reload hashed accounts from disk after hotel-owner staff edits. */
export function refreshStaffAuthCache() {
  globalStore.__rqmStaffAccounts = undefined;
  globalStore.__rqmStaffSecret = undefined;
  return loadOrCreateCredentials();
}

export function readStaffCredentialsFile(): CredentialFile | null {
  loadOrCreateCredentials();
  if (!existsSync(credentialsPath())) return null;
  try {
    return JSON.parse(readFileSync(credentialsPath(), "utf8")) as CredentialFile;
  } catch {
    return null;
  }
}

export function writeStaffCredentialsFile(file: CredentialFile) {
  mkdirSync(dataDir(), { recursive: true });
  writeFileSync(credentialsPath(), `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600 });
  refreshStaffAuthCache();
}

export function destroyStaffSessionsForEmail(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  for (const [id, session] of sessions()) {
    if (session.email === email) sessions().delete(id);
  }
}

export function generateStaffPassword() {
  return randomPassword();
}

export function createStaffSession(
  user: StaffUser,
  meta: { ip: string; userAgent: string },
) {
  // One active session per staff email — steals older stolen cookies.
  for (const [id, session] of sessions()) {
    if (session.email === user.email) sessions().delete(id);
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
    sessions().delete(id);
    return null;
  }
  // Bind session to network + browser in production only (local IP/UA flips break demos).
  if (process.env.NODE_ENV === "production") {
    if (meta?.ip && session.ipHash !== hashSecretMaterial(meta.ip)) {
      sessions().delete(id);
      return null;
    }
    if (meta?.userAgent && session.uaHash !== hashSecretMaterial(meta.userAgent)) {
      sessions().delete(id);
      return null;
    }
  }
  if (meta?.touch !== false) {
    session.lastSeenAt = now;
    session.idleExpiresAt = now + IDLE_TTL_MS;
    sessions().set(id, session);
  }
  return session;
}

export function destroyStaffSession(sealed: string | undefined | null) {
  const id = openSessionId(sealed);
  if (!id) return;
  sessions().delete(id);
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

/** Local/dev only helper for operators — never expose over HTTP. */
export function staffCredentialsFileHint() {
  return credentialsPath();
}
