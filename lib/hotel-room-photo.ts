import { deleteMenuPhoto, menuPhotoUrl, saveMenuPhoto } from "@/lib/menu-photo";

export function hotelRoomPhotoId(token: string) {
  const clean = token.trim().toLowerCase();
  return /^[a-z0-9]{8,40}$/.test(clean) ? `room-${clean}` : "";
}

export function hotelRoomPhotoUrl(slug: string, token: string) {
  const id = hotelRoomPhotoId(token);
  if (!id) return "";
  const url = menuPhotoUrl(slug, id, "");
  return url || "";
}

export function saveHotelRoomPhoto(slug: string, token: string, mime: string, bytes: Buffer) {
  const id = hotelRoomPhotoId(token);
  if (!id) return { ok: false as const, error: "Room not found." };
  return saveMenuPhoto(slug, id, mime, bytes);
}

export function deleteHotelRoomPhoto(slug: string, token: string) {
  const id = hotelRoomPhotoId(token);
  if (!id) return;
  deleteMenuPhoto(slug, id);
}
