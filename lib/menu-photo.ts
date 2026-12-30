import {
  deleteSharedPhoto,
  findSharedPhoto,
  writeSharedPhoto,
} from "@/lib/shared-store";

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function safeId(value: string) {
  return /^[a-z0-9-]{1,80}$/i.test(value) ? value : "";
}

export function menuPhotoPath(slug: string, itemId: string) {
  const id = safeId(itemId);
  const cleanSlug = slug.trim().toLowerCase();
  if (!id || !/^[a-z0-9-]{1,40}$/.test(cleanSlug)) return null;
  const found = findSharedPhoto(cleanSlug, id);
  if (!found) return null;
  const ext = found.mime === "image/png" ? "png" : found.mime === "image/webp" ? "webp" : "jpg";
  return { ext, bytes: found.bytes, type: found.mime };
}

export function menuPhotoUrl(slug: string, itemId: string, fallback: string) {
  return menuPhotoPath(slug, itemId) ? `/api/menu-photo?slug=${encodeURIComponent(slug)}&item=${encodeURIComponent(itemId)}` : fallback;
}

export function deleteMenuPhoto(slug: string, itemId: string) {
  const id = safeId(itemId);
  const cleanSlug = slug.trim().toLowerCase();
  if (!id || !/^[a-z0-9-]{1,40}$/.test(cleanSlug)) return;
  for (const ext of ["jpg", "png", "webp"]) {
    deleteSharedPhoto(cleanSlug, id, ext);
  }
}

export function saveMenuPhoto(slug: string, itemId: string, mime: string, bytes: Buffer) {
  const ext = TYPES[mime];
  const id = safeId(itemId);
  const cleanSlug = slug.trim().toLowerCase();
  if (!ext || !id || !/^[a-z0-9-]{1,40}$/.test(cleanSlug)) {
    return { ok: false as const, error: "Use a JPG, PNG, or WebP photo." };
  }
  if (bytes.length < 32 || bytes.length > 700_000) {
    return { ok: false as const, error: "Photo must be under 700 KB." };
  }
  deleteMenuPhoto(cleanSlug, id);
  writeSharedPhoto(cleanSlug, id, ext, mime, bytes);
  return { ok: true as const, url: menuPhotoUrl(cleanSlug, id, "") };
}

export function readMenuPhoto(slug: string, itemId: string) {
  const found = menuPhotoPath(slug, itemId);
  if (!found) return null;
  return { bytes: found.bytes, type: found.type };
}
