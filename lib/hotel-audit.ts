/** Point 6 — who changed what (in-memory proof log). */

export type HotelAuditEntry = {
  id: string;
  at: number;
  slug: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  summary: string;
  meta?: Record<string, string | number | boolean | null>;
};

const MAX_ENTRIES = 400;

const globalStore = globalThis as typeof globalThis & {
  __rqmHotelAudit?: HotelAuditEntry[];
};

function store() {
  if (!globalStore.__rqmHotelAudit) globalStore.__rqmHotelAudit = [];
  return globalStore.__rqmHotelAudit;
}

export function recordHotelAudit(input: {
  slug: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  summary: string;
  meta?: Record<string, string | number | boolean | null>;
}) {
  const slug = input.slug.trim().toLowerCase();
  if (!slug || !input.action.trim()) return null;
  const entry: HotelAuditEntry = {
    id: `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    slug,
    actorEmail: input.actorEmail.trim().toLowerCase() || "unknown",
    actorRole: input.actorRole.trim() || "unknown",
    action: input.action.trim().slice(0, 64),
    summary: input.summary.trim().slice(0, 200) || input.action.trim(),
    meta: input.meta,
  };
  const list = store();
  list.unshift(entry);
  if (list.length > MAX_ENTRIES) list.length = MAX_ENTRIES;
  return entry;
}

export function listHotelAudit(slug: string, limit = 80) {
  const key = slug.trim().toLowerCase();
  const max = Math.max(1, Math.min(200, Math.floor(limit) || 80));
  return store()
    .filter((entry) => entry.slug === key)
    .slice(0, max);
}
