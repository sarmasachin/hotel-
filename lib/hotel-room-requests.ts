import { readSharedJson, writeSharedJson } from "@/lib/shared-store";

export type HotelRoomRequestKind = "towel" | "water" | "housekeeping";

export type HotelRoomRequest = {
  id: string;
  slug: string;
  stayId: string;
  roomLabel: string;
  kind: HotelRoomRequestKind;
  status: "open" | "done";
  createdAt: number;
  doneAt?: number;
};

const KINDS: HotelRoomRequestKind[] = ["towel", "water", "housekeeping"];

export function parseHotelRoomRequestKind(value: unknown): HotelRoomRequestKind | null {
  return typeof value === "string" && (KINDS as string[]).includes(value) ? (value as HotelRoomRequestKind) : null;
}

export function hotelRoomRequestLabel(kind: HotelRoomRequestKind) {
  if (kind === "towel") return "Towel";
  if (kind === "water") return "Water";
  return "Housekeeping";
}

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
}) {
  const rows = readAll();
  if (rows.some((row) => row.slug === input.slug && row.stayId === input.stayId && row.kind === input.kind && row.status === "open")) {
    return { ok: false as const, error: "This request is already open for the room." };
  }
  const next: HotelRoomRequest = {
    id: `HR-${Date.now().toString(36)}`,
    slug: input.slug,
    stayId: input.stayId,
    roomLabel: input.roomLabel,
    kind: input.kind,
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
