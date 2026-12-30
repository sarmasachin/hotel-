import type { HotelProperty } from "@/lib/hotel-store";
import { resolvedHotelWifiName } from "@/lib/hotel-wifi";
import { readSharedJson, writeSharedJson } from "@/lib/shared-store";

export type StoredHotel = {
  slug: string;
  ownerEmail: string;
  property: HotelProperty;
};

function healWifi(slug: string, property: HotelProperty) {
  for (const room of property.rooms || []) {
    room.wifiName = resolvedHotelWifiName(slug, property.name, room.wifiName);
  }
  return property;
}

function readRows(): StoredHotel[] {
  const parsed = readSharedJson<unknown>("hotel-properties.json");
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((row): row is StoredHotel => {
    if (!row || typeof row !== "object") return false;
    const item = row as Partial<StoredHotel>;
    return typeof item.slug === "string" && typeof item.ownerEmail === "string" && !!item.property;
  });
}

function writeRows(rows: StoredHotel[]) {
  writeSharedJson("hotel-properties.json", rows);
}

export function loadHomeHotel(): HotelProperty | null {
  const parsed = readSharedJson<HotelProperty>("hotel-home.json");
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.rooms)) return null;
  return structuredClone(parsed);
}

export function saveHomeHotel(property: HotelProperty) {
  writeSharedJson("hotel-home.json", property);
}

export function loadExtraHotelMap(): Record<string, HotelProperty> {
  const map: Record<string, HotelProperty> = {};
  for (const row of readRows()) {
    const slug = row.slug.trim().toLowerCase();
    if (!slug || slug === "himalayan-roost") continue;
    map[slug] = healWifi(slug, structuredClone(row.property));
  }
  return map;
}

export function listOwnedHotelSlugs(ownerEmail: string, homeSlug: string) {
  const email = ownerEmail.trim().toLowerCase();
  const slugs = new Set<string>([homeSlug.trim().toLowerCase()]);
  for (const row of readRows()) {
    if (row.ownerEmail.trim().toLowerCase() === email) slugs.add(row.slug.trim().toLowerCase());
  }
  return [...slugs];
}

export function ownerCanUseHotel(ownerEmail: string, homeSlug: string, slug: string) {
  const target = slug.trim().toLowerCase();
  return listOwnedHotelSlugs(ownerEmail, homeSlug).includes(target);
}

export function saveExtraHotel(slug: string, ownerEmail: string, property: HotelProperty) {
  const key = slug.trim().toLowerCase();
  const rows = readRows().filter((row) => row.slug !== key);
  rows.push({
    slug: key,
    ownerEmail: ownerEmail.trim().toLowerCase(),
    property: healWifi(key, structuredClone(property)),
  });
  writeRows(rows);
}

export function saveExtraHotelProperty(slug: string, property: HotelProperty) {
  const key = slug.trim().toLowerCase();
  const rows = readRows();
  const index = rows.findIndex((row) => row.slug === key);
  if (index < 0) return;
  rows[index] = { ...rows[index], property: healWifi(key, structuredClone(property)) };
  writeRows(rows);
}

export function deleteExtraHotel(slug: string) {
  const key = slug.trim().toLowerCase();
  if (!key || key === "himalayan-roost") return false;
  const rows = readRows();
  const next = rows.filter((row) => row.slug !== key);
  if (next.length === rows.length) return false;
  writeRows(next);
  return true;
}
