import { createHash, randomInt, timingSafeEqual } from "crypto";
import { readSharedJson, writeSharedJson } from "@/lib/shared-store";

export type SignupVenue = "hotel" | "restaurant";

export type PendingSignup = {
  venue: SignupVenue;
  email: string;
  codeHash: string;
  expiresAt: number;
  tries: number;
  salt: string;
  hash: string;
  ownerName: string;
  placeName: string;
  slug: string;
  reception?: string;
  phone?: string;
  address?: string;
  upiId?: string;
};

const STORE = "signup-pending.json";
const TTL_MS = 10 * 60 * 1000;

function codeHash(email: string, code: string) {
  return createHash("sha256").update(`${email}:${code}`).digest("hex");
}

function isPendingSignup(row: PendingSignup | undefined): row is PendingSignup {
  return Boolean(row && typeof row.email === "string" && typeof row.codeHash === "string" && typeof row.expiresAt === "number");
}

function readRaw(): Record<string, PendingSignup> {
  const parsed = readSharedJson<Record<string, PendingSignup>>(STORE);
  if (!parsed || typeof parsed !== "object") return {};
  const next: Record<string, PendingSignup> = {};
  for (const [key, row] of Object.entries(parsed)) {
    if (isPendingSignup(row)) next[key] = row;
  }
  return next;
}

function pruneExpired(rows: Record<string, PendingSignup>) {
  const now = Date.now();
  const next: Record<string, PendingSignup> = {};
  for (const [key, row] of Object.entries(rows)) {
    if (row.expiresAt > now) next[key] = row;
  }
  return next;
}

function readAll(): Record<string, PendingSignup> {
  return pruneExpired(readRaw());
}

function writeAll(rows: Record<string, PendingSignup>) {
  writeSharedJson(STORE, rows, 0o600);
}

function pendingKey(venue: SignupVenue, email: string) {
  return `${venue}:${email.trim().toLowerCase()}`;
}

export function newSignupCode() {
  return String(randomInt(100000, 1000000));
}

export function clearPendingSignup(venue: SignupVenue, emailRaw: string) {
  const rows = readRaw();
  const key = pendingKey(venue, emailRaw);
  if (!rows[key]) return;
  delete rows[key];
  writeAll(pruneExpired(rows));
}

export function savePendingSignup(input: Omit<PendingSignup, "codeHash" | "expiresAt" | "tries">, code: string) {
  const rows = readAll();
  const email = input.email.trim().toLowerCase();
  rows[pendingKey(input.venue, email)] = {
    ...input,
    email,
    codeHash: codeHash(email, code),
    expiresAt: Date.now() + TTL_MS,
    tries: 0,
  };
  writeAll(rows);
}

export function verifyPendingSignup(venue: SignupVenue, emailRaw: string, codeRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const code = codeRaw.trim();
  const rows = readRaw();
  const key = pendingKey(venue, email);
  const row = rows[key];
  if (!row) return { ok: false as const, error: "No signup OTP is waiting. Start again." };
  if (Date.now() > row.expiresAt) {
    delete rows[key];
    writeAll(pruneExpired(rows));
    return { ok: false as const, error: "That OTP expired. Start signup again." };
  }
  row.tries += 1;
  if (row.tries > 5) {
    delete rows[key];
    writeAll(pruneExpired(rows));
    return { ok: false as const, error: "Too many tries. Start signup again." };
  }
  const next = Buffer.from(codeHash(email, code));
  const current = Buffer.from(row.codeHash);
  const match = next.length === current.length && timingSafeEqual(next, current) && /^\d{6}$/.test(code);
  if (!match) {
    rows[key] = row;
    writeAll(pruneExpired(rows));
    return { ok: false as const, error: "Wrong OTP. Try again." };
  }
  delete rows[key];
  writeAll(pruneExpired(rows));
  return { ok: true as const, pending: row };
}
