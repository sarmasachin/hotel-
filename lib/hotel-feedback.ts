import { readSharedJson, writeSharedJson } from "@/lib/shared-store";

export type HotelFeedback = {
  id: string;
  slug: string;
  stayId: string;
  roomLabel: string;
  rating: number;
  comment: string;
  createdAt: number;
};

function readAll(): HotelFeedback[] {
  const parsed = readSharedJson<unknown>("hotel-feedback.json");
  return Array.isArray(parsed) ? parsed.filter(isFeedback) : [];
}

function isFeedback(value: unknown): value is HotelFeedback {
  if (!value || typeof value !== "object") return false;
  const row = value as HotelFeedback;
  return typeof row.id === "string" && typeof row.slug === "string" && typeof row.stayId === "string";
}

function writeAll(rows: HotelFeedback[]) {
  writeSharedJson("hotel-feedback.json", rows);
}

export function listHotelFeedback(slug: string) {
  return readAll()
    .filter((row) => row.slug === slug)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 100);
}

export function removeHotelFeedbackForSlug(slug: string) {
  writeAll(readAll().filter((row) => row.slug !== slug));
}

export function addHotelFeedback(input: {
  slug: string;
  stayId: string;
  roomLabel: string;
  rating: number;
  comment: string;
}) {
  const rows = readAll();
  if (rows.some((row) => row.slug === input.slug && row.stayId === input.stayId)) {
    return { ok: false as const, error: "Feedback already sent for this stay." };
  }
  const next: HotelFeedback = {
    id: `HF-${Date.now().toString(36)}`,
    slug: input.slug,
    stayId: input.stayId,
    roomLabel: input.roomLabel,
    rating: input.rating,
    comment: input.comment,
    createdAt: Date.now(),
  };
  writeAll([next, ...rows].slice(0, 200));
  return { ok: true as const, feedback: next };
}
