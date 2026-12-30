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

function readAll(): Record<string, PendingSignup> {
  const parsed = readSharedJson<Record<string, PendingSignup>>(STORE);
  if (!parsed || typeof parsed !== "object") return {};
  const now = Date.now();
  const next: Record<string, PendingSignup> = {};
  for (const [key, row] of Object.entries(parsed)) {
    if (row && typeof row.email === "string" && row.expiresAt > now) next[key] = row;
  }
  return next;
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
  const rows = readAll();
  const key = pendingKey(venue, email);
  const row = rows[key];
  if (!row) return { ok: false as const, error: "No signup code is waiting. Start again." };
  if (Date.now() > row.expiresAt) {
    delete rows[key];
    writeAll(rows);
    return { ok: false as const, error: "That code expired. Start signup again." };
  }
  row.tries += 1;
  if (row.tries > 5) {
    delete rows[key];
    writeAll(rows);
    return { ok: false as const, error: "Too many tries. Start signup again." };
  }
  const next = Buffer.from(codeHash(email, code));
  const current = Buffer.from(row.codeHash);
  const match = next.length === current.length && timingSafeEqual(next, current) && /^\d{6}$/.test(code);
  if (!match) {
    rows[key] = row;
    writeAll(rows);
    return { ok: false as const, error: "Wrong code. Try again." };
  }
  delete rows[key];
  writeAll(rows);
  return { ok: true as const, pending: row };
}
