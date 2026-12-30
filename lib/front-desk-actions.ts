import { cookies } from "next/headers";
import { type StayGuest } from "@/lib/demo-hotel";
import { getStayPhase } from "@/lib/hotel-stay";
import {
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseFrontDesk,
} from "@/lib/staff-auth";
import { staffClientMeta } from "@/lib/staff-guard";

export async function requireFrontDesk(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseFrontDesk(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

export function roomPayload(
  room: {
    room: string;
    roomLabel: string;
    roomType?: string;
    roomToken: string;
    stayId: string;
    checkInAt: string;
    checkOutAt: string;
    housekeeping?: string;
    guestNameMasked?: string;
    guestEmailMasked?: string;
    stayGuests?: StayGuest[];
    guestCounts?: { total: number; adults: number; children: number };
  },
  extra: Record<string, unknown> = {},
) {
  return {
    room: room.room,
    roomLabel: room.roomLabel,
    roomType: room.roomType || "Standard",
    roomToken: room.roomToken,
    stayId: room.stayId,
    checkInAt: room.checkInAt,
    checkOutAt: room.checkOutAt,
    housekeeping: room.housekeeping || "ready",
    stayPhase: getStayPhase(room),
    guestNameMasked: room.guestNameMasked,
    guestEmailMasked: room.guestEmailMasked,
    stayGuests: room.stayGuests || [],
    guestCounts: room.guestCounts || {
      total: (room.stayGuests || []).length,
      adults: (room.stayGuests || []).filter((g) => g.kind === "adult").length,
      children: (room.stayGuests || []).filter((g) => g.kind === "child").length,
    },
    ...extra,
  };
}
