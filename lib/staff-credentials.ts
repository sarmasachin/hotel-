import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "crypto";
import path from "path";
import { defaultDevAccounts, migrateCredentialAccounts } from "@/lib/staff-seed";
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

export function normalizeVenue(value: unknown): StaffVenue {
  return value === "hotel" ? "hotel" : "restaurant";
}

const SCRYPT_KEYLEN = 64;

const globalStore = globalThis as typeof globalThis & {
  __rqmStaffAccounts?: StaffAccount[];
  __rqmStaffSecret?: string;
  __rqmStaffCredRev?: string;
};

function credentialsPath() {
  return path.join(process.cwd(), ".data", "staff-credentials.json");
}

export function hashSecretMaterial(value: string) {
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

function loadOrCreateCredentials(): { secret: string; accounts: StaffAccount[] } {
  const rev = sharedRevision("staff-credentials.json");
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
    // Stale in-memory cache from older builds — reload from disk.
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

  let file: CredentialFile | null = readSharedJson<CredentialFile>("staff-credentials.json");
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
    file = {
      secret: envSecret || randomBytes(48).toString("hex"),
      accounts: defaultDevAccounts({
        kitchen: envKitchen,
        reception: envReception,
        waiter: envWaiter,
        owner: envOwner,
        hotelOwner: envHotelOwner,
        hotelReception: envHotelReception,
        hotelKitchen: envHotelKitchen,
      }),
    };
    // Secret file stays off HTTP. Gitignored via .data/
    writeSharedJson("staff-credentials.json", file, 0o600);
  } else {
    const before = JSON.stringify(file.accounts);
    file.accounts = migrateCredentialAccounts(file.accounts, {
      waiter: envWaiter,
      hotelOwner: envHotelOwner,
      hotelReception: envHotelReception,
      hotelKitchen: envHotelKitchen,
    });
    if (JSON.stringify(file.accounts) !== before) {
      writeSharedJson("staff-credentials.json", file, 0o600);
    }
  }

  const secret = envSecret || file.secret;
  const accounts = hashAccounts(file.accounts);

  globalStore.__rqmStaffSecret = secret;
  globalStore.__rqmStaffAccounts = accounts;
  globalStore.__rqmStaffCredRev = sharedRevision("staff-credentials.json");
  return { secret, accounts };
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
  globalStore.__rqmStaffCredRev = undefined;
  return loadOrCreateCredentials();
}

export function readStaffCredentialsFile(): CredentialFile | null {
  loadOrCreateCredentials();
  const file = readSharedJson<CredentialFile>("staff-credentials.json");
  if (!file || !Array.isArray(file.accounts)) return null;
  return file;
}

export function writeStaffCredentialsFile(file: CredentialFile) {
  writeSharedJson("staff-credentials.json", file, 0o600);
  refreshStaffAuthCache();
}

export function generateStaffPassword() {
  return randomPassword();
}

export function staffCredentialsFileHint() {
  return credentialsPath();
}

/** Home hotel slug from the staff account. Session slug can move when the owner switches hotels. */
export function staffHomeSlugForEmail(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return "";
  const account = loadOrCreateCredentials().accounts.find((entry) => entry.email === email && !entry.disabled);
  return account?.slug?.trim().toLowerCase() || "";
}
