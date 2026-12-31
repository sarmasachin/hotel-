import { readSharedJson, writeSharedJson } from "@/lib/shared-store";
import {
  cleanRoomRequestNote,
  hotelRoomRequestLabel,
  parseHotelRoomRequestKind,
  type HotelRoomRequestKind,
} from "@/lib/hotel-room-request-options";

export {
  HOTEL_ROOM_REQUEST_OPTIONS,
  cleanRoomRequestNote,
  hotelRoomRequestLabel,
  parseHotelRoomRequestKind,
  type HotelRoomRequestKind,
} from "@/lib/hotel-room-request-options";

export type HotelRoomRequest = {
  id: string;
  slug: string;
  stayId: string;
  roomLabel: string;
  kind: HotelRoomRequestKind;
  note?: string;
  status: "open" | "done";
  createdAt: number;
  doneAt?: number;
};

function isRequest(value: unknown): value is HotelRoomRequest {
  if (!value || typeof value !== "object") return false;
  const row = value as HotelRoomRequest;
  return typeof row.id === "string" && typeof row.slug === "string" && parseHotelRoomRequestKind(row.kind) !== null;
}

function readAll(): HotelRoomRequest[] {
  const parsed = readSharedJson<unknown>("hotel-room-requests.json");
  return Array.isArray(parsed) ? parsed.filter(isRequest) : [];
}

function writeAll(rows: HotelRoomRequest[]) {
  writeSharedJson("hotel-room-requests.json", rows);
}

export function listHotelRoomRequests(slug: string) {
  return readAll()
    .filter((row) => row.slug === slug)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 80);
}

export function addHotelRoomRequest(input: {
  slug: string;
  stayId: string;
  roomLabel: string;
  kind: HotelRoomRequestKind;
  note?: string;
}) {
  const rows = readAll();
  if (
    rows.some(
      (row) =>
        row.slug === input.slug &&
        row.stayId === input.stayId &&
        row.kind === input.kind &&
        row.status === "open",
    )
  ) {
    return {
      ok: false as const,
      error: `${hotelRoomRequestLabel(input.kind)} request is already open for this room.`,
    };
  }
  const note = cleanRoomRequestNote(input.note);
  const next: HotelRoomRequest = {
    id: `HR-${Date.now().toString(36)}`,
    slug: input.slug,
    stayId: input.stayId,
    roomLabel: input.roomLabel,
    kind: input.kind,
    note: note || undefined,
    status: "open",
    createdAt: Date.now(),
  };
  writeAll([next, ...rows].slice(0, 200));
  return { ok: true as const, request: next };
}

export function removeHotelRoomRequestsForSlug(slug: string) {
  writeAll(readAll().filter((row) => row.slug !== slug));
}

export function completeHotelRoomRequest(slug: string, id: string) {
  const rows = readAll();
  const index = rows.findIndex((row) => row.slug === slug && row.id === id);
  if (index < 0) return null;
  if (rows[index].status === "done") return rows[index];
  rows[index] = { ...rows[index], status: "done", doneAt: Date.now() };
  writeAll(rows);
  return rows[index];
}
