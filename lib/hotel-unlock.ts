type UnlockRecord = {
  slug: string;
  token: string;
  stayId: string;
  expiresAt: number;
};

const globalStore = globalThis as typeof globalThis & {
  __hotelUnlockStore?: Map<string, UnlockRecord>;
};

function store() {
  if (!globalStore.__hotelUnlockStore) globalStore.__hotelUnlockStore = new Map();
  return globalStore.__hotelUnlockStore;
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
  return id;
}

export function readUnlockSession(sessionId: string) {
  const id = sessionId?.trim() || "";
  if (!id) return null;
  const record = store().get(id);
  if (!record) return null;
  if (Date.now() > record.expiresAt) {
    store().delete(id);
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
  return true;
}

export function revokeUnlockSession(sessionId: string) {
  store().delete(sessionId.trim());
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
  return removed;
}
