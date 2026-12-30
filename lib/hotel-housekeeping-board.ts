import { listHotelOwnerRooms } from "@/lib/hotel-store";
import { getStayPhase } from "@/lib/hotel-stay";

/** Housekeeping board — room status only. No guest name, email, phone, or Wi‑Fi. */
export function listHousekeepingRooms(slug: string) {
  const property = listHotelOwnerRooms(slug);
  if (!property) return null;
  return {
    slug: property.slug,
    name: property.name,
    rooms: property.rooms.map((room) => ({
      room: room.room,
      roomLabel: room.roomLabel,
      roomType: room.roomType,
      roomToken: room.roomToken,
      housekeeping: room.housekeeping,
      stayPhase: getStayPhase(room),
    })),
  };
}
