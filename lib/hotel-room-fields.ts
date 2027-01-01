export type HotelRoomStatus = "available" | "out_of_order";
export type HotelBedType = "King" | "Queen" | "Twin" | "Double";

export const hotelBedTypeOptions: HotelBedType[] = ["King", "Queen", "Twin", "Double"];
export const DEFAULT_ROOM_MAX_GUESTS = 2;

export function parseHotelRoomStatus(raw: unknown): HotelRoomStatus | null {
  const value = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (value === "available" || value === "ready") return "available";
  if (value === "out_of_order" || value === "ooo" || value === "blocked" || value === "maintenance") {
    return "out_of_order";
  }
  return null;
}

export function parseHotelBedType(raw: unknown): HotelBedType | "" | null {
  const value = String(raw || "").trim();
  if (!value) return "";
  return (hotelBedTypeOptions as string[]).includes(value) ? (value as HotelBedType) : null;
}

export function parseRoomFloor(raw: unknown): string | null {
  const value = String(raw || "").trim().replace(/\s+/g, " ");
  if (!value) return "";
  if (value.length > 20) return null;
  return value;
}

export function parseRoomMaxGuests(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === "") return DEFAULT_ROOM_MAX_GUESTS;
  const value = Math.round(Number(raw));
  if (!Number.isInteger(value) || value < 1 || value > 2) return null;
  return value;
}

export function roomMaxGuests(room: { maxGuests?: number }) {
  const value = Math.round(Number(room.maxGuests));
  if (!Number.isInteger(value) || value < 1 || value > 2) return DEFAULT_ROOM_MAX_GUESTS;
  return value;
}

export function roomIsOutOfOrder(room: { roomStatus?: string | null }) {
  return room.roomStatus === "out_of_order";
}

export function formatHotelRoomStatus(status?: string | null) {
  return roomIsOutOfOrder({ roomStatus: status }) ? "Out of order" : "Available";
}

export function normalizeHotelRoomFields(room: {
  floor?: string;
  maxGuests?: number;
  bedType?: string;
  roomStatus?: string;
}) {
  const floor = parseRoomFloor(room.floor);
  room.floor = floor === null ? "" : floor;
  const maxGuests = parseRoomMaxGuests(room.maxGuests);
  room.maxGuests = maxGuests === null ? DEFAULT_ROOM_MAX_GUESTS : maxGuests;
  const bedType = parseHotelBedType(room.bedType);
  room.bedType = bedType === null ? "" : bedType;
  room.roomStatus = parseHotelRoomStatus(room.roomStatus) || "available";
}
