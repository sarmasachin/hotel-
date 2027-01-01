import { hotelRateForType } from "@/lib/hotel-billing-settings";
import { hotelRoomPhotoUrl } from "@/lib/hotel-room-photo";
import {
  parseHotelBedType,
  parseHotelRoomStatus,
  parseRoomFloor,
  roomMaxGuests,
} from "@/lib/hotel-room-fields";
import { roomSnapshot } from "@/lib/hotel-room-view";
import type { RoomSeed } from "@/lib/hotel-store";

export function ownerRoomPayload(slug: string, room: RoomSeed) {
  const nightlyRate = typeof room.nightlyRate === "number" && room.nightlyRate > 0 ? Math.round(room.nightlyRate) : 0;
  const floor = parseRoomFloor(room.floor);
  const bedType = parseHotelBedType(room.bedType);
  return {
    ...roomSnapshot(room),
    wifiName: room.wifiName,
    qrPath: `/${slug}/room?t=${encodeURIComponent(room.roomToken)}`,
    floor: floor === null ? "" : floor,
    maxGuests: roomMaxGuests(room),
    bedType: bedType || "",
    roomStatus: parseHotelRoomStatus(room.roomStatus) || "available",
    qrPaused: room.qrPaused === true,
    nightlyRate,
    effectiveRate: nightlyRate > 0 ? nightlyRate : hotelRateForType(slug, room.roomType),
    photoUrl: hotelRoomPhotoUrl(slug, room.roomToken),
  };
}
