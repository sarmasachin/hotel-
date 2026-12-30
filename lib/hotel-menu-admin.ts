import { hotels, persistCustomHotel } from "@/lib/hotel-store";
import { parseRoomServiceServes, type RoomServiceItem } from "@/lib/hotel-types";

const img = (file: string) => `/hotel/menu/${file}`;

const CATEGORY_IMAGE: Record<string, string> = {
  Beverages: img("tea.jpg"),
  Breakfast: img("toast.jpg"),
  Snacks: img("fries.jpg"),
  Chinese: img("noodles.jpg"),
  Salads: img("salad.jpg"),
  Veg: img("mix-veg.jpg"),
  "Roti & Rice": img("rice.jpg"),
  "Non-veg": img("butter-chicken.jpg"),
  Desserts: img("kheer.jpg"),
};

function slugifyMenuId(category: string, name: string) {
  return `${category}-${name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 72);
}

function categoryImage(category: string) {
  return CATEGORY_IMAGE[category] || img("fries.jpg");
}

function cleanCategoryName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function hasCategory(categories: string[], value: string) {
  return categories.some((entry) => entry === value);
}

export function listHotelMenu(slug: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  return {
    slug,
    name: found.name,
    categories: found.serviceCategories,
    items: found.serviceItems.map((entry) => ({
      ...entry,
      serves: entry.serves || "1",
      soldOut: entry.soldOut === true,
    })),
  };
}

export function addHotelMenuItem(
  slug: string,
  input: {
    name?: string;
    category?: string;
    price?: number;
    detail?: string;
    serves?: string;
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const name = input.name?.trim() || "";
  const categoryRaw = input.category?.trim() || "";
  const detail = input.detail?.trim() || "";
  const price = Number(input.price);
  const serves = parseRoomServiceServes(input.serves ?? "1");
  if (name.length < 2 || name.length > 80) return null;
  if (!hasCategory(found.serviceCategories, categoryRaw)) return null;
  if (!Number.isFinite(price) || price < 0 || price > 100000) return null;
  if (detail.length > 120) return null;
  if (!serves) return null;

  let id = slugifyMenuId(categoryRaw, name);
  if (!id) return null;
  if (found.serviceItems.some((entry) => entry.id === id)) {
    id = `${id}-${Date.now().toString(36).slice(-4)}`;
  }

  const item: RoomServiceItem = {
    id,
    name,
    category: categoryRaw,
    price: Math.round(price),
    serves,
    image: categoryImage(categoryRaw),
    soldOut: false,
  };
  if (detail) item.detail = detail;
  found.serviceItems = [...found.serviceItems, item];
  persistCustomHotel(slug);
  return { ...item, soldOut: false };
}

export function updateHotelMenuItem(
  slug: string,
  itemId: string,
  patch: {
    name?: string;
    category?: string;
    price?: number;
    detail?: string | null;
    serves?: string;
    soldOut?: boolean;
  },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const index = found.serviceItems.findIndex((entry) => entry.id === itemId.trim());
  if (index < 0) return null;
  const current = found.serviceItems[index];
  const next: RoomServiceItem = { ...current };

  if (typeof patch.name === "string") {
    const name = patch.name.trim();
    if (name.length < 2 || name.length > 80) return null;
    next.name = name;
  }
  if (typeof patch.category === "string") {
    const category = patch.category.trim();
    if (!hasCategory(found.serviceCategories, category)) return null;
    next.category = category;
    if (!patch.name && next.image === categoryImage(current.category)) {
      next.image = categoryImage(category);
    }
  }
  if (typeof patch.price === "number") {
    if (!Number.isFinite(patch.price) || patch.price < 0 || patch.price > 100000) return null;
    next.price = Math.round(patch.price);
  }
  if (patch.detail === null) {
    delete next.detail;
  } else if (typeof patch.detail === "string") {
    const detail = patch.detail.trim();
    if (detail.length > 120) return null;
    if (detail) next.detail = detail;
    else delete next.detail;
  }
  if (typeof patch.serves === "string") {
    const serves = parseRoomServiceServes(patch.serves);
    if (!serves) return null;
    next.serves = serves;
  }
  if (typeof patch.soldOut === "boolean") next.soldOut = patch.soldOut;

  found.serviceItems = found.serviceItems.map((entry, i) => (i === index ? next : entry));
  persistCustomHotel(slug);
  return { ...next, soldOut: next.soldOut === true };
}

export function addHotelMenuCategory(slug: string, nameRaw: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const name = cleanCategoryName(nameRaw);
  if (name.length < 2 || name.length > 30) {
    return { ok: false as const, error: "Enter a category name between 2 and 30 characters." };
  }
  if (name.toLowerCase() === "menu") {
    return { ok: false as const, error: "Menu is reserved for the full guest list." };
  }
  if (found.serviceCategories.some((entry) => entry.toLowerCase() === name.toLowerCase())) {
    return { ok: false as const, error: "That category already exists." };
  }
  found.serviceCategories = [...found.serviceCategories, name];
  persistCustomHotel(slug);
  return { ok: true as const, categories: found.serviceCategories };
}

export function deleteHotelMenuCategory(slug: string, nameRaw: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };
  const name = cleanCategoryName(nameRaw);
  if (!found.serviceCategories.includes(name)) {
    return { ok: false as const, error: "Category not found." };
  }
  if (found.serviceItems.some((item) => item.category === name)) {
    return { ok: false as const, error: "Move or delete items in this category first." };
  }
  if (found.serviceCategories.length < 2) {
    return { ok: false as const, error: "Keep at least one category." };
  }
  found.serviceCategories = found.serviceCategories.filter((entry) => entry !== name);
  persistCustomHotel(slug);
  return { ok: true as const, categories: found.serviceCategories };
}

export function deleteHotelMenuItem(slug: string, itemId: string) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return null;
  const id = itemId.trim();
  const before = found.serviceItems.length;
  found.serviceItems = found.serviceItems.filter((entry) => entry.id !== id);
  if (found.serviceItems.length === before) return null;
  persistCustomHotel(slug);
  return { id, deleted: true as const };
}
