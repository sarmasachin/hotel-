import { menuPhotoUrl } from "@/lib/menu-photo";

export function withHotelMenuPhoto<T extends { id: string; image: string }>(slug: string, item: T): T {
  return { ...item, image: menuPhotoUrl(slug, item.id, item.image) };
}

export function withHotelMenuPhotos<T extends { id: string; image: string }>(slug: string, items: T[]): T[] {
  return items.map((item) => withHotelMenuPhoto(slug, item));
}
