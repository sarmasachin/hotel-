import { getHotelBillingSettings } from "@/lib/hotel-billing-settings";
import { withHotelMenuPhotos } from "@/lib/hotel-menu-photos";
import { hotels } from "@/lib/hotel-store";
import { listOwnerTables } from "@/lib/owner-tables";
import type { Diet, MenuItem } from "@/lib/demo-menu";

function inferDiet(name: string, category: string): Diet {
  const hay = `${name} ${category}`.toLowerCase();
  if (/non[- ]?veg|chicken|mutton|fish|prawn|lamb|pork|beef|keema/.test(hay)) return "nonveg";
  if (/\begg\b|omelette|omelet|bhurji/.test(hay)) return "egg";
  return "veg";
}

export function getHotelRestaurantBridge(slug: string): {
  name: string;
  upiId: string;
  gstPercent: number;
  gstin: string;
  categories: string[];
  items: MenuItem[];
  tables: { id: string; label: string }[];
} | null {
  const key = slug.trim().toLowerCase();
  const found = hotels()[key];
  if (!found || !found.venueTypes?.includes("hotel")) return null;
  const billing = getHotelBillingSettings(key);
  const serviceItems = withHotelMenuPhotos(key, found.serviceItems || []);
  const items: MenuItem[] = serviceItems.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category || "Menu",
    diet: inferDiet(item.name, item.category || ""),
    price: item.price,
    detail: item.detail,
    image: item.image,
    soldOut: Boolean(item.soldOut),
  }));
  const categories = Array.isArray(found.serviceCategories) && found.serviceCategories.length > 0
    ? found.serviceCategories
    : [...new Set(items.map((item) => item.category))];
  const tables = listOwnerTables(key)
    .filter((table) => table.active !== false)
    .map((table) => ({ id: table.id, label: table.label }));
  return {
    name: found.name,
    upiId: billing?.upiId || "",
    gstPercent: billing?.gstPercent ?? 5,
    gstin: billing?.gstin || "",
    categories,
    items,
    tables,
  };
}
