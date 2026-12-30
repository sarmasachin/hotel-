import { readSharedJson, writeSharedJson } from "@/lib/shared-store";

export type RestaurantPlace = {
  slug: string;
  name: string;
  upiId: string;
};

function readPlaces(): RestaurantPlace[] {
  const parsed = readSharedJson<unknown>("restaurant-places.json");
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((row): row is RestaurantPlace => {
    if (!row || typeof row !== "object") return false;
    const item = row as Partial<RestaurantPlace>;
    return typeof item.slug === "string" && typeof item.name === "string" && typeof item.upiId === "string";
  });
}

export function findRestaurantPlace(slugRaw: string) {
  const slug = slugRaw.trim().toLowerCase();
  if (!slug || slug === "annapurna") return null;
  return readPlaces().find((row) => row.slug === slug) || null;
}

export function saveRestaurantPlace(place: RestaurantPlace) {
  const slug = place.slug.trim().toLowerCase();
  const next = readPlaces().filter((row) => row.slug !== slug);
  next.push({ slug, name: place.name.trim(), upiId: place.upiId.trim().toLowerCase() });
  writeSharedJson("restaurant-places.json", next);
}

export function removeRestaurantPlace(slugRaw: string) {
  const slug = slugRaw.trim().toLowerCase();
  if (!slug || slug === "annapurna") return;
  writeSharedJson(
    "restaurant-places.json",
    readPlaces().filter((row) => row.slug !== slug),
  );
}
