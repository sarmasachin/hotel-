import { readStoredSettings, writeStoredSettings, type StoredSettings } from "@/lib/local-store";

export type OwnerRestaurantSettings = StoredSettings;

export function getOwnerSettings(slug: string): OwnerRestaurantSettings {
  return readStoredSettings(slug);
}

function validTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function setOwnerSettings(slug: string, patch: OwnerRestaurantSettings) {
  const prev = getOwnerSettings(slug);
  const next: OwnerRestaurantSettings = { ...prev };

  if (typeof patch.name === "string") {
    const name = patch.name.trim().replace(/\s+/g, " ");
    if (name.length >= 2 && name.length <= 60) next.name = name;
  }
  if (typeof patch.upiId === "string") {
    const upiId = patch.upiId.trim().toLowerCase();
    if (isValidUpiId(upiId)) next.upiId = upiId;
  }
  if (typeof patch.open === "boolean") next.open = patch.open;
  if (typeof patch.gstPercent === "number" && Number.isFinite(patch.gstPercent)) {
    next.gstPercent = Math.min(28, Math.max(0, Math.round(patch.gstPercent)));
  }
  if (typeof patch.gstin === "string") {
    const gstin = patch.gstin.trim().toUpperCase();
    next.gstin = gstin.length === 0 || /^[0-9A-Z]{15}$/.test(gstin) ? gstin : prev.gstin;
  }
  if (typeof patch.openTime === "string" && (patch.openTime === "" || validTime(patch.openTime))) next.openTime = patch.openTime;
  if (typeof patch.closeTime === "string" && (patch.closeTime === "" || validTime(patch.closeTime))) next.closeTime = patch.closeTime;

  writeStoredSettings(slug, next);
  return next;
}

function minutesNow(now: Date) {
  return now.getHours() * 60 + now.getMinutes();
}

function parseMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function withinOpeningHours(settings: OwnerRestaurantSettings, now: Date) {
  const start = settings.openTime || "";
  const end = settings.closeTime || "";
  if (!validTime(start) || !validTime(end) || start === end) return true;
  const current = minutesNow(now);
  const from = parseMinutes(start);
  const to = parseMinutes(end);
  if (from < to) return current >= from && current < to;
  return current >= from || current < to;
}

export function resolveRestaurantProfile(
  slug: string,
  base: { name: string; upiId: string },
  now?: Date,
): {
  name: string;
  upiId: string;
  open: boolean;
  acceptingOrders: boolean;
  gstPercent: number;
  gstin: string;
  openTime: string;
  closeTime: string;
} {
  const patch = getOwnerSettings(slug);
  const manualOpen = patch.open !== false;
  return {
    name: typeof patch.name === "string" && patch.name.length >= 2 ? patch.name : base.name,
    upiId: typeof patch.upiId === "string" && patch.upiId.length > 0 ? patch.upiId : base.upiId,
    open: manualOpen,
    acceptingOrders: manualOpen && (now ? withinOpeningHours(patch, now) : true),
    gstPercent: typeof patch.gstPercent === "number" ? patch.gstPercent : 0,
    gstin: typeof patch.gstin === "string" ? patch.gstin : "",
    openTime: patch.openTime || "",
    closeTime: patch.closeTime || "",
  };
}

export function isValidUpiId(value: string) {
  return /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,64}$/i.test(value.trim());
}
