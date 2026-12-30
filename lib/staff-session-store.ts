import type { StaffSession } from "@/lib/staff-credentials";
import { readSharedJson, sharedRevision, writeSharedJson } from "@/lib/shared-store";

const deletedIds = new Set<string>();

function isSession(value: unknown): value is StaffSession {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<StaffSession>;
  return (
    typeof row.id === "string" &&
    row.id.length >= 32 &&
    typeof row.email === "string" &&
    typeof row.csrf === "string" &&
    typeof row.absoluteExpiresAt === "number" &&
    typeof row.idleExpiresAt === "number"
  );
}

export function staffSessionRevision() {
  return sharedRevision("staff-sessions.json");
}

export function markStaffSessionDeleted(id: string) {
  if (id) deletedIds.add(id);
}

export function loadStaffSessionMap() {
  const map = new Map<string, StaffSession>();
  const rows = readSharedJson<unknown>("staff-sessions.json");
  if (!Array.isArray(rows)) return map;
  const now = Date.now();
  for (const row of rows) {
    if (!isSession(row)) continue;
    if (row.absoluteExpiresAt <= now || row.idleExpiresAt <= now) continue;
    map.set(row.id, row);
  }
  return map;
}

export function saveStaffSessionMap(sessions: Map<string, StaffSession>) {
  const now = Date.now();
  const merged = loadStaffSessionMap();
  for (const id of deletedIds) merged.delete(id);
  for (const [id, session] of sessions) merged.set(id, session);
  const rows = [...merged.values()].filter(
    (session) => session.absoluteExpiresAt > now && session.idleExpiresAt > now,
  );
  writeSharedJson("staff-sessions.json", rows, 0o600);
  deletedIds.clear();
}
