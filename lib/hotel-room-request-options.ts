export const HOTEL_ROOM_REQUEST_OPTIONS = [
  { kind: "housekeeping", label: "Clean room" },
  { kind: "towel", label: "Towel" },
  { kind: "water", label: "Drinking water" },
  { kind: "heater", label: "Room heater" },
  { kind: "blanket", label: "Extra blanket" },
  { kind: "pillow", label: "Extra pillow" },
  { kind: "extra_bed", label: "Extra bed" },
  { kind: "toiletries", label: "Toiletries" },
  { kind: "freshener", label: "Garbage / freshener" },
  { kind: "iron", label: "Iron & board" },
  { kind: "hair_dryer", label: "Hair dryer" },
  { kind: "kettle", label: "Kettle / tea-coffee" },
  { kind: "maintenance", label: "Maintenance" },
] as const;

export type HotelRoomRequestKind = (typeof HOTEL_ROOM_REQUEST_OPTIONS)[number]["kind"];

const LABEL_MAP = new Map<HotelRoomRequestKind, string>(
  HOTEL_ROOM_REQUEST_OPTIONS.map((item) => [item.kind, item.label]),
);

export function parseHotelRoomRequestKind(value: unknown): HotelRoomRequestKind | null {
  if (typeof value !== "string") return null;
  const clean = value.trim().toLowerCase() as HotelRoomRequestKind;
  return LABEL_MAP.has(clean) ? clean : null;
}

export function hotelRoomRequestLabel(kind: HotelRoomRequestKind) {
  if (kind === "housekeeping") return "Clean room";
  return LABEL_MAP.get(kind) || kind;
}

export function cleanRoomRequestNote(value: unknown) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, 120);
}
