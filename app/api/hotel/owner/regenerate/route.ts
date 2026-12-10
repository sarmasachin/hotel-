import { getDemoHotel, regenerateRoomToken } from "@/lib/demo-hotel";
import { badRequestJson, roomNotFoundJson } from "@/lib/hotel-fail";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitedJson,
} from "@/lib/hotel-rate-limit";
import { revokeUnlocksForRoom } from "@/lib/hotel-unlock";

function ownerKeyOk(key: string) {
  const expected = (process.env.HOTEL_OWNER_KEY || "demo-owner-key").trim();
  return Boolean(key) && key === expected;
}

/**
 * Point 5 — owner regenerates room token after QR leak suspicion.
 * Old forever-QR link dies; print/stick new QR with newToken.
 */
export async function POST(request: Request) {
  let body: { slug?: string; token?: string; ownerKey?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequestJson();
  }

  const slug = body.slug?.trim() || "";
  const token = body.token?.trim() || "";
  const ownerKey = body.ownerKey?.trim() || "";
  if (!slug || !token) return roomNotFoundJson();

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`owner-regen:${ip}`, 10, 60 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  if (!ownerKeyOk(ownerKey)) {
    return Response.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  // Confirm room exists before mutate
  if (!getDemoHotel(slug, token)) return roomNotFoundJson();

  const revoked = revokeUnlocksForRoom(slug, token);
  const result = regenerateRoomToken(slug, token);
  if (!result) return roomNotFoundJson();

  return Response.json({
    ok: true,
    room: result.room,
    roomLabel: result.roomLabel,
    oldToken: result.oldToken,
    newToken: result.newToken,
    stayId: result.stayId,
    wifiName: result.wifiName,
    wifiPassword: result.wifiPassword,
    unlocksRevoked: revoked,
    qrPath: `/${slug}/room?t=${result.newToken}`,
  });
}
