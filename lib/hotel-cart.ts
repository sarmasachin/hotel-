import type { RoomServiceItem } from "@/lib/demo-hotel";

export type HotelPlacedOrder = {
  id: string;
  name: string;
  phone: string;
  email: string;
  note: string;
  roomLabel: string;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  placedAt?: number;
};

/** Point 3: cart/order isolated per room stay — never shared across rooms */
export function hotelScope(slug: string, roomToken: string, stayId: string) {
  return `${slug}:${roomToken}:${stayId}`;
}

function cartKey(scope: string) {
  return `rqm-hotel-cart:${scope}`;
}

function orderKey(scope: string) {
  return `rqm-hotel-order:${scope}`;
}

export function readHotelCart(scope: string): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(cartKey(scope));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const qty: Record<string, number> = {};
    for (const [id, value] of Object.entries(parsed)) {
      const count = Number(value);
      if (Number.isInteger(count) && count > 0 && count <= 20) qty[id] = count;
    }
    return qty;
  } catch {
    return {};
  }
}

export function writeHotelCart(scope: string, qty: Record<string, number>) {
  sessionStorage.setItem(cartKey(scope), JSON.stringify(qty));
}

export function pruneRoomCart(scope: string, items: RoomServiceItem[], current: Record<string, number>) {
  const allowed = new Map(items.map((item) => [item.id, item]));
  let changed = false;
  const next: Record<string, number> = {};
  for (const [id, count] of Object.entries(current)) {
    const item = allowed.get(id);
    if (!item || item.soldOut) {
      changed = true;
      continue;
    }
    next[id] = count;
  }
  if (!changed && Object.keys(next).length === Object.keys(current).length) return current;
  writeHotelCart(scope, next);
  return next;
}

export function writeHotelOrder(scope: string, order: HotelPlacedOrder) {
  sessionStorage.setItem(orderKey(scope), JSON.stringify(order));
}

export function clearHotelOrder(scope: string) {
  sessionStorage.removeItem(orderKey(scope));
}

export type HotelCartLine = { item: RoomServiceItem; count: number };

export function cartLines(items: RoomServiceItem[], qty: Record<string, number>): HotelCartLine[] {
  return items
    .filter((item) => !item.soldOut && (qty[item.id] ?? 0) > 0)
    .map((item) => ({ item, count: qty[item.id] }));
}
