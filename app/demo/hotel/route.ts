import { NextResponse } from "next/server";
import { listFrontDeskRooms } from "@/lib/hotel-store";
import { getStayPhase } from "@/lib/hotel-stay";

const DEMO_SLUG = "himalayan-roost";

function relativeRedirect(location: string) {
  return new NextResponse(null, {
    status: 307,
    headers: {
      Location: location,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET() {
  const property = listFrontDeskRooms(DEMO_SLUG);
  if (!property || property.rooms.length === 0) {
    return relativeRedirect("/login?venue=hotel");
  }
  const now = Date.now();
  // Prefer an active stay room so the public demo opens cleanly; fall back to the first room.
  const picked =
    property.rooms.find((room) => getStayPhase(room, now) === "active") ||
    property.rooms[0];

  return relativeRedirect(`/${DEMO_SLUG}/room?t=${encodeURIComponent(picked.roomToken)}`);
}
