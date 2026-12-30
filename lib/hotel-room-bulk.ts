import { addHotelRoom } from "@/lib/hotel-rooms-admin";
import { hotels } from "@/lib/hotel-store";

function parseRoomBound(raw: unknown) {
  const value = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!/^\d{1,8}$/.test(value)) return null;
  return Number(value);
}

export function bulkAddHotelRooms(
  slug: string,
  input: { from?: string; to?: string; roomType?: string; floor?: string },
) {
  const found = hotels()[slug];
  if (!found?.venueTypes.includes("hotel")) return { ok: false as const, error: "Hotel not found." };

  const from = parseRoomBound(input.from);
  const to = parseRoomBound(input.to);
  if (from === null || to === null) {
    return { ok: false as const, error: "Enter numeric room numbers for bulk add." };
  }
  if (to < from) return { ok: false as const, error: "Last room number must be after the first." };
  const count = to - from + 1;
  if (count > 40) return { ok: false as const, error: "Bulk add can create up to 40 rooms at a time." };
  if (found.rooms.length + count > 80) {
    return { ok: false as const, error: "Room limit reached (80)." };
  }

  const planned: string[] = [];
  for (let n = from; n <= to; n += 1) planned.push(String(n));
  const existing = new Set(found.rooms.map((room) => room.room.toUpperCase()));
  const missing = planned.filter((room) => !existing.has(room));
  if (missing.length === 0) {
    return { ok: false as const, error: "Those room numbers already exist." };
  }
  if (found.rooms.length + missing.length > 80) {
    return { ok: false as const, error: "Room limit reached (80)." };
  }

  const rooms = [];
  for (const room of missing) {
    const created = addHotelRoom(slug, {
      room,
      roomLabel: `Room ${room}`,
      roomType: input.roomType,
      floor: input.floor,
    });
    if (!created.ok) return created;
    rooms.push(created.room);
  }
  return {
    ok: true as const,
    rooms,
    skipped: planned.length - missing.length,
  };
}
