import { readSharedJson, writeSharedJson } from "@/lib/shared-store";

const DELETED_STAFF_FILE = "hotel-staff-tombstones.json";

export function readDeletedStaffEmails(slug: string): Set<string> {
  const raw = readSharedJson<Record<string, string[]>>(DELETED_STAFF_FILE) || {};
  const list = raw[slug];
  return new Set(Array.isArray(list) ? list.map((e) => String(e || "").trim().toLowerCase()).filter(Boolean) : []);
}

export function markStaffEmailDeleted(slug: string, email: string) {
  const raw = readSharedJson<Record<string, string[]>>(DELETED_STAFF_FILE) || {};
  const next = new Set(Array.isArray(raw[slug]) ? raw[slug] : []);
  next.add(email.trim().toLowerCase());
  raw[slug] = [...next];
  writeSharedJson(DELETED_STAFF_FILE, raw);
}

export function clearStaffEmailDeleted(slug: string, email: string) {
  const raw = readSharedJson<Record<string, string[]>>(DELETED_STAFF_FILE) || {};
  if (!Array.isArray(raw[slug])) return;
  const target = email.trim().toLowerCase();
  const filtered = raw[slug].filter((e) => String(e || "").trim().toLowerCase() !== target);
  if (filtered.length === raw[slug].length) return;
  raw[slug] = filtered;
  writeSharedJson(DELETED_STAFF_FILE, raw);
}

export function isDefaultStaffEmail(slug: string, email: string) {
  const lower = email.trim().toLowerCase();
  return (
    lower === `reception@${slug}.demo` ||
    lower === `kitchen@${slug}.demo` ||
    lower === `housekeeping@${slug}.demo`
  );
}
