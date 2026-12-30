import { createHash, randomBytes } from "crypto";
import path from "path";
import { defaultDevAccounts, migrateCredentialAccounts } from "@/lib/staff-seed";
import { dummyStaffPasswordCheck, hashStaffPassword, staffPasswordMatches } from "@/lib/staff-password";
import { readSharedJson, sharedRevision, writeSharedJson } from "@/lib/shared-store";

export type StaffRole = "kitchen" | "reception" | "waiter" | "owner" | "housekeeping";
export type StaffVenue = "restaurant" | "hotel";

export type StaffUser = {
  email: string;
  role: StaffRole;
  slug: string;
  name: string;
  venue: StaffVenue;
  disabled?: boolean;
};

export type StaffCredentialRecord = StaffUser & {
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

type StoredAccount = Partial<StaffUser> & {
  password?: string;
  salt?: string;
  hash?: string;
  disabled?: boolean;
};

type CredentialFile = {
  secret: string;
  accounts: StaffCredentialRecord[];
};

type StoredCredentialFile = {
  secret?: string;
  accounts?: StoredAccount[];
};

export function normalizeVenue(value: unknown): StaffVenue {
  return value === "hotel" ? "hotel" : "restaurant";
}

const globalStore = globalThis as typeof globalThis & {
  __rqmStaffAccounts?: StaffCredentialRecord[];
  __rqmStaffSecret?: string;
  __rqmStaffCredRev?: string;
};

function credentialsPath() {
  return path.join(process.cwd(), ".data", "staff-credentials.json");
}

export function hashSecretMaterial(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function randomPassword() {
  for (let i = 0; i < 8; i += 1) {
    const password = randomBytes(18).toString("base64url");
    if (/[A-Za-z]/.test(password) && /[0-9]/.test(password) && password.length >= 10) return password;
  }
  return `Staff${randomBytes(12).toString("hex")}9`;
}

export function sealStaffPassword(password: string) {
  return hashStaffPassword(password);
}

function toHashedAccount(entry: StoredAccount): StaffCredentialRecord | null {
  const email = String(entry.email || "").trim().toLowerCase();
  const role = entry.role;
  const slug = String(entry.slug || "").trim();
  if (!email || !role || !slug) return null;
  const base = {
    email,
    role,
    slug,
    name: String(entry.name || role || "Staff"),
    venue: normalizeVenue(entry.venue),
    disabled: entry.disabled === true,
  };
  if (entry.salt && entry.hash && !entry.password) {
    return { ...base, salt: entry.salt, hash: entry.hash };
  }
  if (typeof entry.password === "string" && entry.password) {
    return { ...base, ...hashStaffPassword(entry.password) };
  }
  if (entry.salt && entry.hash) {
    return { ...base, salt: entry.salt, hash: entry.hash };
  }
  return null;
}

function accountsNeedRewrite(accounts: StoredAccount[] | undefined) {
  if (!Array.isArray(accounts)) return true;
  return accounts.some((entry) => Boolean(entry.password) || !entry.salt || !entry.hash);
}

function loadOrCreateCredentials(): { secret: string; accounts: StaffCredentialRecord[] } {
  const rev = sharedRevision("staff-credentials.json");
  const disk = readSharedJson<StoredCredentialFile>("staff-credentials.json");
  if (accountsNeedRewrite(disk?.accounts)) {
    globalStore.__rqmStaffAccounts = undefined;
    globalStore.__rqmStaffSecret = undefined;
    globalStore.__rqmStaffCredRev = undefined;
  }
  if (globalStore.__rqmStaffAccounts && globalStore.__rqmStaffSecret && globalStore.__rqmStaffCredRev === rev) {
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
    const hasRestaurantWaiter = cached.some(
      (entry) => entry.venue === "restaurant" && entry.role === "waiter" && entry.slug === "annapurna",
    );
    if (venuesOk && hasHotelOwner && hasHotelReception && hasHotelKitchen && hasRestaurantWaiter) {
      return { secret: globalStore.__rqmStaffSecret, accounts: cached };
    }
    globalStore.__rqmStaffAccounts = undefined;
  }

  const envSecret = process.env.STAFF_SESSION_SECRET?.trim();
  const envKitchen = process.env.STAFF_KITCHEN_PASSWORD?.trim();
  const envReception = process.env.STAFF_RECEPTION_PASSWORD?.trim();
  const envWaiter = process.env.STAFF_WAITER_PASSWORD?.trim();
  const envOwner = process.env.STAFF_OWNER_PASSWORD?.trim();
  const envHotelOwner = process.env.STAFF_HOTEL_OWNER_PASSWORD?.trim();
  const envHotelReception = process.env.STAFF_HOTEL_RECEPTION_PASSWORD?.trim();
  const envHotelKitchen = process.env.STAFF_HOTEL_KITCHEN_PASSWORD?.trim();

  let file = readSharedJson<StoredCredentialFile>("staff-credentials.json");
  if (file && (!file.secret || !Array.isArray(file.accounts))) file = null;

  if (process.env.NODE_ENV === "production") {
    if (
      !envSecret ||
      !envKitchen ||
      !envReception ||
      !envWaiter ||
      !envOwner ||
      !envHotelOwner ||
      !envHotelReception ||
      !envHotelKitchen
    ) {
      throw new Error(
        "Staff auth requires STAFF_SESSION_SECRET and STAFF_*_PASSWORD env vars in production.",
      );
    }
  }

  if (!file) {
    const created = defaultDevAccounts({
      kitchen: envKitchen,
      reception: envReception,
      waiter: envWaiter,
      owner: envOwner,
      hotelOwner: envHotelOwner,
      hotelReception: envHotelReception,
      hotelKitchen: envHotelKitchen,
    });
    file = { secret: envSecret || randomBytes(48).toString("hex"), accounts: created };
    writeSharedJson("staff-credentials.json", file, 0o600);
  } else {
    const migrated = migrateCredentialAccounts(file.accounts || [], {
      waiter: envWaiter,
      hotelOwner: envHotelOwner,
      hotelReception: envHotelReception,
      hotelKitchen: envHotelKitchen,
    });
    const hashed = migrated.map((entry) => toHashedAccount(entry)).filter((entry): entry is StaffCredentialRecord => !!entry);
    const rewrite = accountsNeedRewrite(file.accounts) || hashed.length !== (file.accounts || []).length
      || JSON.stringify(hashed.map(publicShape)) !== JSON.stringify((file.accounts || []).map(publicShape));
    file = { secret: file.secret || envSecret || randomBytes(48).toString("hex"), accounts: hashed };
    if (rewrite) writeSharedJson("staff-credentials.json", file, 0o600);
  }

  const secret = envSecret || file.secret || randomBytes(48).toString("hex");
  const accounts = (file.accounts || [])
    .map((entry) => toHashedAccount(entry))
    .filter((entry): entry is StaffCredentialRecord => !!entry);

  globalStore.__rqmStaffSecret = secret;
  globalStore.__rqmStaffAccounts = accounts;
  globalStore.__rqmStaffCredRev = sharedRevision("staff-credentials.json");
  return { secret, accounts };
}

function publicShape(entry: StoredAccount | StaffCredentialRecord) {
  return {
    email: String(entry.email || "").toLowerCase(),
    role: entry.role,
    slug: entry.slug,
    name: entry.name,
    venue: entry.venue,
    disabled: entry.disabled === true,
  };
}

export function sessionSecret() {
  return loadOrCreateCredentials().secret;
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
  if (!account) {
    dummyStaffPasswordCheck(password);
    return null;
  }
  if (!staffPasswordMatches(password, account.salt, account.hash)) return null;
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

export function refreshStaffAuthCache() {
  globalStore.__rqmStaffAccounts = undefined;
  globalStore.__rqmStaffSecret = undefined;
  globalStore.__rqmStaffCredRev = undefined;
  return loadOrCreateCredentials();
}

export function readStaffCredentialsFile(): CredentialFile | null {
  loadOrCreateCredentials();
  const file = readSharedJson<StoredCredentialFile>("staff-credentials.json");
  if (!file?.secret || !Array.isArray(file.accounts)) return null;
  const accounts = file.accounts
    .map((entry) => toHashedAccount(entry))
    .filter((entry): entry is StaffCredentialRecord => !!entry);
  return { secret: file.secret, accounts };
}

export function writeStaffCredentialsFile(file: CredentialFile) {
  const accounts = file.accounts
    .map((entry) => toHashedAccount(entry))
    .filter((entry): entry is StaffCredentialRecord => !!entry);
  writeSharedJson("staff-credentials.json", { secret: file.secret, accounts }, 0o600);
  refreshStaffAuthCache();
}

export function generateStaffPassword() {
  return randomPassword();
}

export function staffCredentialsFileHint() {
  return credentialsPath();
}

export function staffHomeSlugForEmail(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return "";
  const account = loadOrCreateCredentials().accounts.find((entry) => entry.email === email && !entry.disabled);
  return account?.slug?.trim().toLowerCase() || "";
}
