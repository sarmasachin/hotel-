import { getDemoHotel, isHotelRoomServiceOpen } from "@/lib/hotel-store";
import { badRequestJson, roomNotFoundJson, unlockDeniedJson } from "@/lib/hotel-fail";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitedJson,
} from "@/lib/hotel-rate-limit";
import { assertStayActive } from "@/lib/hotel-stay";
import { assertUnlockSession, revokeUnlockSession } from "@/lib/hotel-unlock";
import {
  addKitchenTicket,
  createOrderId,
  publicTicketView,
  type KitchenTicket,
} from "@/lib/kitchen-orders";

/** Guest room-service place — unlock + active stay required. Charged to room. */
export async function POST(request: Request) {
  let body: {
    slug?: string;
    token?: string;
    unlockSession?: string;
    note?: string;
    lines?: { id?: string; qty?: number }[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequestJson();
  }

  const slug = body.slug?.trim() || "";
  const token = body.token?.trim() || "";
  const unlockSession = body.unlockSession?.trim() || "";
  if (!slug || !token) return roomNotFoundJson();

  const ip = clientKeyFromRequest(request);
  const limited = checkRateLimit(`hotel-order:${ip}:${slug}:${token}`, 20, 10 * 60 * 1000);
  if (!limited.ok) return rateLimitedJson(limited.retryAfterSec);

  const hotel = getDemoHotel(slug, token);
  if (!hotel) return roomNotFoundJson();
  if (hotel.qrPaused) {
    if (unlockSession) revokeUnlockSession(unlockSession);
    return Response.json({ ok: false, error: "This room QR is temporarily paused. Please contact reception." }, { status: 403 });
  }

  const stay = assertStayActive(hotel);
  if (!stay.ok) {
    if (unlockSession) revokeUnlockSession(unlockSession);
    return Response.json({ ok: false, error: stay.error, stayPhase: stay.phase }, { status: 403 });
  }

  if (!isHotelRoomServiceOpen(slug)) {
    return Response.json(
      { ok: false, error: "Room service is closed right now. Please call reception." },
      { status: 403 },
    );
  }

  const unlock = assertUnlockSession(unlockSession, slug, token);
  if (!unlock.ok) return unlockDeniedJson();
  if (unlock.stayId !== hotel.stayId) {
    revokeUnlockSession(unlockSession);
    return unlockDeniedJson();
  }

  const note = (body.note || "").trim().slice(0, 120);
  const rawLines = Array.isArray(body.lines)
    ? body.lines
        .map((line) => ({
          id: String(line.id || "").trim(),
          qty: Number(line.qty),
        }))
        .filter((line) => line.id && Number.isInteger(line.qty) && line.qty > 0 && line.qty <= 20)
    : [];
  if (rawLines.length === 0) {
    return Response.json({ ok: false, error: "Add something from the menu first." }, { status: 400 });
  }

  const menuById = new Map(hotel.serviceItems.map((item) => [item.id, item]));
  const lines: { id: string; name: string; qty: number; price: number }[] = [];
  for (const line of rawLines) {
    const menuItem = menuById.get(line.id);
    if (!menuItem) {
      return Response.json({ ok: false, error: "This menu item was already removed. Please refresh the menu." }, { status: 400 });
    }
    if (menuItem.soldOut) {
      return Response.json({ ok: false, error: `${menuItem.name} is sold out.` }, { status: 400 });
    }
    lines.push({
      id: menuItem.id,
      name: menuItem.name,
      qty: line.qty,
      price: menuItem.price,
    });
  }

  const total = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const now = Date.now();
  const ticket: KitchenTicket = {
    id: createOrderId(slug),
    slug,
    table: hotel.room,
    tableLabel: hotel.roomLabel,
    stayId: hotel.stayId,
    roomToken: hotel.roomToken,
    pay: "later",
    claim: false,
    paid: true,
    paidAt: now,
    paidBy: "room-folio",
    name: hotel.guestName,
    phone: hotel.guestPhone,
    email: hotel.guestEmail,
    note,
    lines,
    total,
    placedAt: now,
    kitchen: "received",
    updatedAt: now,
  };
  addKitchenTicket(ticket);

  return Response.json(
    { ok: true, order: publicTicketView(ticket) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
