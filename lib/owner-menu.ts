import {
  readMenuRecord,
  writeMenuRecord,
  type MenuModifier,
  type OwnerMenuExtra,
  type OwnerMenuRecord,
} from "@/lib/local-store";
import { menuPhotoUrl } from "@/lib/menu-photo";

export type OwnerItemOverride = {
  soldOut?: boolean;
  price?: number;
  name?: string;
  category?: string;
  diet?: "veg" | "nonveg" | "egg";
  detail?: string;
  deleted?: boolean;
};

function record(slug: string): OwnerMenuRecord {
  const current = readMenuRecord(slug);
  return {
    overrides: current.overrides || {},
    extras: Array.isArray(current.extras) ? current.extras : [],
    categories: Array.isArray(current.categories) ? current.categories : undefined,
    modifiers: current.modifiers && typeof current.modifiers === "object" ? current.modifiers : {},
  };
}

export function getOwnerOverrides(slug: string) {
  return record(slug).overrides;
}

export function setOwnerItemOverride(slug: string, itemId: string, patch: OwnerItemOverride) {
  const current = record(slug);
  const prev = current.overrides[itemId] || {};
  const next: OwnerItemOverride = { ...prev };

  if (typeof patch.soldOut === "boolean") next.soldOut = patch.soldOut;
  if (typeof patch.price === "number" && Number.isFinite(patch.price) && patch.price >= 0) {
    next.price = Math.round(patch.price);
  }
  if (typeof patch.name === "string") next.name = patch.name;
  if (typeof patch.category === "string") next.category = patch.category;
  if (patch.diet === "veg" || patch.diet === "nonveg" || patch.diet === "egg") next.diet = patch.diet;
  if (typeof patch.detail === "string") next.detail = patch.detail;
  if (typeof patch.deleted === "boolean") next.deleted = patch.deleted;

  current.overrides[itemId] = next;
  writeMenuRecord(slug, current);
  return next;
}

export function addOwnerMenuItem(slug: string, item: OwnerMenuExtra) {
  const current = record(slug);
  if (current.extras.some((entry) => entry.id === item.id) || current.overrides[item.id]) {
    return { ok: false as const, error: "Menu item already exists." };
  }
  current.extras.push(item);
  writeMenuRecord(slug, current);
  return { ok: true as const, item };
}

export function deleteOwnerMenuItem(slug: string, itemId: string) {
  const current = record(slug);
  const extraIndex = current.extras.findIndex((entry) => entry.id === itemId);
  if (extraIndex >= 0) {
    current.extras.splice(extraIndex, 1);
    delete current.overrides[itemId];
    writeMenuRecord(slug, current);
    return true;
  }
  current.overrides[itemId] = { ...(current.overrides[itemId] || {}), deleted: true };
  writeMenuRecord(slug, current);
  return true;
}

function applyPatch<T extends { id: string; name: string; category: string; diet: string; price: number; detail?: string }>(
  item: T,
  patch?: OwnerItemOverride,
) {
  return {
    ...item,
    name: patch?.name || item.name,
    category: patch?.category || item.category,
    diet: patch?.diet || item.diet,
    detail: patch?.detail ?? item.detail,
    price: typeof patch?.price === "number" ? patch.price : item.price,
    soldOut: patch?.soldOut === true,
  };
}

export function applyOwnerOverrides<
  T extends { id: string; name: string; category: string; diet: string; price: number; detail?: string; image: string },
>(slug: string, items: T[]): Array<T & { soldOut: boolean }> {
  const current = record(slug);
  const base = items
    .filter((item) => current.overrides[item.id]?.deleted !== true)
    .map((item) => applyPatch(item, current.overrides[item.id]));
  const extras = current.extras
    .filter((item) => current.overrides[item.id]?.deleted !== true)
    .map((item) =>
      applyPatch(
        {
          ...item,
          image: "/menu/veg-thali.jpg",
        },
        current.overrides[item.id],
      ),
    );
  return [...base, ...extras].map((item) => ({
    ...item,
    image: menuPhotoUrl(slug, item.id, item.image),
    modifiers: current.modifiers?.[item.id] || [],
  })) as Array<T & { soldOut: boolean; modifiers: MenuModifier[] }>;
}

export function ownerMenuCategories(slug: string, base: string[]) {
  const current = record(slug);
  const names = new Set(current.categories && current.categories.length > 0 ? current.categories : base);
  for (const item of current.extras) {
    if (current.overrides[item.id]?.deleted === true) continue;
    names.add(current.overrides[item.id]?.category || item.category);
  }
  for (const patch of Object.values(current.overrides)) {
    if (patch.deleted || !patch.category) continue;
    names.add(patch.category);
  }
  return [...names];
}

function cleanCategory(name: string) {
  return name.trim().replace(/\s+/g, " ");
}

export function addOwnerCategory(slug: string, name: string, base: string[]) {
  const nextName = cleanCategory(name);
  if (nextName.length < 2 || nextName.length > 30) {
    return { ok: false as const, error: "Enter a category name between 2 and 30 characters." };
  }
  const categories = ownerMenuCategories(slug, base);
  if (categories.some((entry) => entry.toLowerCase() === nextName.toLowerCase())) {
    return { ok: false as const, error: "That category already exists." };
  }
  const current = record(slug);
  writeMenuRecord(slug, { ...current, categories: [...categories, nextName] });
  return { ok: true as const, categories: ownerMenuCategories(slug, base) };
}

export function renameOwnerCategory(
  slug: string,
  from: string,
  to: string,
  base: string[],
  items: { id: string; category: string }[],
) {
  const nextName = cleanCategory(to);
  const categories = ownerMenuCategories(slug, base);
  if (!categories.includes(from)) return { ok: false as const, error: "Category not found." };
  if (nextName.length < 2 || nextName.length > 30) {
    return { ok: false as const, error: "Enter a category name between 2 and 30 characters." };
  }
  if (categories.some((entry) => entry !== from && entry.toLowerCase() === nextName.toLowerCase())) {
    return { ok: false as const, error: "That category already exists." };
  }
  const current = record(slug);
  const renamed = categories.map((entry) => (entry === from ? nextName : entry));
  const extras = current.extras.map((item) => (item.category === from ? { ...item, category: nextName } : item));
  const overrides = { ...current.overrides };
  for (const item of items) {
    if (item.category !== from) continue;
    overrides[item.id] = { ...(overrides[item.id] || {}), category: nextName };
  }
  for (const [id, patch] of Object.entries(overrides)) {
    if (patch.category === from) overrides[id] = { ...patch, category: nextName };
  }
  writeMenuRecord(slug, { ...current, categories: renamed, extras, overrides });
  return { ok: true as const, categories: ownerMenuCategories(slug, base) };
}

export function deleteOwnerCategory(slug: string, name: string, base: string[], used: string[]) {
  const categories = ownerMenuCategories(slug, base);
  if (!categories.includes(name)) return { ok: false as const, error: "Category not found." };
  if (used.includes(name)) return { ok: false as const, error: "Move or delete items in this category first." };
  if (categories.length <= 1) return { ok: false as const, error: "Keep at least one category." };
  const current = record(slug);
  writeMenuRecord(slug, { ...current, categories: categories.filter((entry) => entry !== name) });
  return { ok: true as const, categories: ownerMenuCategories(slug, base) };
}

export function setOwnerModifiers(slug: string, itemId: string, modifiers: MenuModifier[]) {
  const clean: MenuModifier[] = [];
  for (const modifier of modifiers.slice(0, 8)) {
    const name = modifier.name.trim().replace(/\s+/g, " ");
    const price = Math.round(Number(modifier.price));
    if (name.length < 2 || name.length > 30 || !Number.isFinite(price) || price < 0 || price > 5000) {
      return { ok: false as const, error: "Each add-on needs a name and a price from 0 to 5000." };
    }
    const id = modifier.id?.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `mod-${clean.length + 1}`;
    clean.push({ id, name, price });
  }
  const current = record(slug);
  writeMenuRecord(slug, { ...current, modifiers: { ...(current.modifiers || {}), [itemId]: clean } });
  return { ok: true as const, modifiers: clean };
}
