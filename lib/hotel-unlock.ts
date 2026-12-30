import { readSharedJson, sharedRevision, writeSharedJson } from "@/lib/shared-store";

type UnlockRecord = {
  slug: string;
  token: string;
  stayId: string;
  expiresAt: number;
};

const globalStore = globalThis as typeof globalThis & {
  __hotelUnlockStore?: Map<string, UnlockRecord>;
  __hotelUnlockRev?: string;
};

function store() {
  const rev = sharedRevision("hotel-unlock.json");
  if (!globalStore.__hotelUnlockStore || globalStore.__hotelUnlockRev !== rev) {
    const map = new Map<string, UnlockRecord>();
    const rows = readSharedJson<Record<string, UnlockRecord>>("hotel-unlock.json");
    if (rows && typeof rows === "object") {
      for (const [id, record] of Object.entries(rows)) {
        if (record && typeof record.slug === "string") map.set(id, record);
      }
    }
    globalStore.__hotelUnlockStore = map;
    globalStore.__hotelUnlockRev = rev;
  }
  return globalStore.__hotelUnlockStore;
}

function persist() {
  writeSharedJson("hotel-unlock.json", Object.fromEntries(store()), 0o600);
  globalStore.__hotelUnlockRev = sharedRevision("hotel-unlock.json");
}

function randomId() {
  return `uk_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function createUnlockSession(slug: string, token: string, stayId: string, ttlMs = 12 * 60 * 60 * 1000) {
  const id = randomId();
  store().set(id, {
    slug,
    token,
    stayId,
    expiresAt: Date.now() + ttlMs,
  });
  persist();
  return id;
}

export function readUnlockSession(sessionId: string) {
  const id = sessionId?.trim() || "";
  if (!id) return null;
  const record = store().get(id);
  if (!record) return null;
  if (Date.now() > record.expiresAt) {
    store().delete(id);
    persist();
    return null;
  }
  return record;
}

export function assertUnlockSession(sessionId: string, slug: string, token: string) {
  const record = readUnlockSession(sessionId);
  if (!record) return { ok: false as const, error: "Unlock expired. Verify check-in again." };
  // Point 4: cross-room / forged session → fail closed, revoke, no hint
  if (record.slug !== slug || record.token !== token) {
    store().delete(sessionId.trim());
    persist();
    return { ok: false as const, error: "Unlock expired. Verify check-in again." };
  }
  return { ok: true as const, stayId: record.stayId };
}

/** Test/helper: force-expire a session (Point 4 expire path) */
export function expireUnlockSession(sessionId: string) {
  const id = sessionId.trim();
  const record = store().get(id);
  if (!record) return false;
  record.expiresAt = Date.now() - 1;
  store().set(id, record);
  persist();
  return true;
}

export function revokeUnlockSession(sessionId: string) {
  store().delete(sessionId.trim());
  persist();
}

/** Point 5 — owner revoke: kill every unlock for this forever-QR room token */
export function revokeUnlocksForRoom(slug: string, token: string) {
  let removed = 0;
  for (const [id, record] of store().entries()) {
    if (record.slug === slug && record.token === token) {
      store().delete(id);
      removed += 1;
    }
  }
  if (removed > 0) persist();
  return removed;
}
