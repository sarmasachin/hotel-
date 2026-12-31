import { createHash, randomInt, timingSafeEqual } from "crypto";
import { readSharedJson, writeSharedJson } from "@/lib/shared-store";

type PendingReset = {
  email: string;
  codeHash: string;
  expiresAt: number;
  tries: number;
};

const STORE = "password-reset.json";
const TTL_MS = 10 * 60 * 1000;

function codeHash(email: string, code: string) {
  return createHash("sha256").update(`reset:${email}:${code}`).digest("hex");
}

function isPendingReset(row: PendingReset | undefined): row is PendingReset {
  return Boolean(row && typeof row.email === "string" && typeof row.codeHash === "string" && typeof row.expiresAt === "number");
}

function readRaw(): Record<string, PendingReset> {
  const parsed = readSharedJson<Record<string, PendingReset>>(STORE);
  if (!parsed || typeof parsed !== "object") return {};
  const next: Record<string, PendingReset> = {};
  for (const [key, row] of Object.entries(parsed)) {
    if (isPendingReset(row)) next[key] = row;
  }
  return next;
}

function pruneExpired(rows: Record<string, PendingReset>) {
  const now = Date.now();
  const next: Record<string, PendingReset> = {};
  for (const [key, row] of Object.entries(rows)) {
    if (row.expiresAt > now) next[key] = row;
  }
  return next;
}

function readAll(): Record<string, PendingReset> {
  return pruneExpired(readRaw());
}

function writeAll(rows: Record<string, PendingReset>) {
  writeSharedJson(STORE, rows, 0o600);
}

function pendingKey(email: string) {
  return email.trim().toLowerCase();
}

export function newPasswordResetCode() {
  return String(randomInt(100000, 1000000));
}

export function savePendingPasswordReset(emailRaw: string, code: string) {
  const email = pendingKey(emailRaw);
  const rows = readAll();
  rows[email] = {
    email,
    codeHash: codeHash(email, code),
    expiresAt: Date.now() + TTL_MS,
    tries: 0,
  };
  writeAll(rows);
}

export function clearPendingPasswordReset(emailRaw: string) {
  const email = pendingKey(emailRaw);
  const rows = readRaw();
  if (!rows[email]) return;
  delete rows[email];
  writeAll(pruneExpired(rows));
}

export function verifyPendingPasswordReset(emailRaw: string, codeRaw: string) {
  const email = pendingKey(emailRaw);
  const code = codeRaw.trim();
  const rows = readRaw();
  const row = rows[email];
  if (!row) return { ok: false as const, error: "No OTP is waiting. Start again." };
  if (Date.now() > row.expiresAt) {
    delete rows[email];
    writeAll(pruneExpired(rows));
    return { ok: false as const, error: "That OTP expired. Start again." };
  }
  row.tries += 1;
  if (row.tries > 5) {
    delete rows[email];
    writeAll(pruneExpired(rows));
    return { ok: false as const, error: "Too many tries. Start again." };
  }
  const next = Buffer.from(codeHash(email, code));
  const current = Buffer.from(row.codeHash);
  const match = next.length === current.length && timingSafeEqual(next, current) && /^\d{6}$/.test(code);
  if (!match) {
    rows[email] = row;
    writeAll(pruneExpired(rows));
    return { ok: false as const, error: "Wrong OTP. Try again." };
  }
  delete rows[email];
  writeAll(pruneExpired(rows));
  return { ok: true as const, email };
}
