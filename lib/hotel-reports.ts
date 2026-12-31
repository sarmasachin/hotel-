import { formatHotelRupee } from "@/lib/demo-hotel";
import { readRoomFolioFields } from "@/lib/hotel-folio-ops";
import { getDemoHotel, listFrontDeskRooms } from "@/lib/hotel-store";
import { buildStayFolio, parseFolioPayMethod } from "@/lib/hotel-folio";
import { getStayPhase } from "@/lib/hotel-stay";
import { listKitchenTickets } from "@/lib/kitchen-orders";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function startOfDay(now = Date.now()) {
  const ist = new Date(now + IST_OFFSET_MS);
  return Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST_OFFSET_MS;
}

export type HotelReports = {
  asOf: string;
  occupancyPercent: number;
  roomsTotal: number;
  roomsOccupied: number;
  roomsVacant: number;
  checkInsToday: number;
  checkOutsToday: number;
  housekeepingDirty: number;
  housekeepingCleaning: number;
  housekeepingReady: number;
  pendingKitchen: number;
  kitchenReceived: number;
  kitchenPreparing: number;
  kitchenReady: number;
  roomServiceOrdersToday: number;
  roomServiceSalesToday: number;
  roomServiceSalesTodayLabel: string;
  topItemsToday: { name: string; qty: number }[];
  folioSettledTodayCount: number;
  folioSettledToday: number;
  folioSettledTodayLabel: string;
  folioOpenRemaining: number;
  folioOpenRemainingLabel: string;
};

/** Point 5 — owner day/ops report (live, no guess). */
export function buildHotelReports(slug: string, now = Date.now()): HotelReports | null {
  const property = listFrontDeskRooms(slug);
  if (!property) return null;

  const todayStart = startOfDay(now);
  const rooms = property.rooms.map((room) => ({
    ...room,
    stayPhase: getStayPhase(room, now),
  }));

  const roomsTotal = rooms.length;
  const roomsOccupied = rooms.filter((room) => room.stayPhase === "active").length;
  const roomsVacant = roomsTotal - roomsOccupied;
  const occupancyPercent =
    roomsTotal === 0 ? 0 : Math.round((roomsOccupied / roomsTotal) * 1000) / 10;

  // Desk event stamps only (stay window labels are not check-in/out events).
  const checkInsToday = rooms.filter((room) => {
    const full = getDemoHotel(slug, room.roomToken);
    const at = Date.parse(full?.lastCheckInAt || "");
    return Number.isFinite(at) && at >= todayStart && at <= now;
  }).length;

  const checkOutsToday = rooms.filter((room) => {
    const full = getDemoHotel(slug, room.roomToken);
    const at = Date.parse(full?.lastCheckoutAt || "");
    return Number.isFinite(at) && at >= todayStart && at <= now;
  }).length;

  const housekeepingDirty = rooms.filter((r) => (r.housekeeping || "ready") === "dirty").length;
  const housekeepingCleaning = rooms.filter((r) => (r.housekeeping || "ready") === "cleaning").length;
  const housekeepingReady = rooms.filter((r) => (r.housekeeping || "ready") === "ready").length;

  const tickets = listKitchenTickets(slug);
  const today = tickets.filter((ticket) => ticket.placedAt >= todayStart);
  const pending = tickets.filter(
    (ticket) =>
      ticket.kitchen === "received" || ticket.kitchen === "preparing" || ticket.kitchen === "ready",
  );

  const roomServiceSalesToday = today.reduce((sum, ticket) => sum + ticket.total, 0);
  const topMap = new Map<string, number>();
  for (const ticket of today) {
    for (const line of ticket.lines) {
      topMap.set(line.name, (topMap.get(line.name) || 0) + line.qty);
    }
  }
  const topItemsToday = [...topMap.entries()]
    .map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 8);

  let folioSettledToday = 0;
  let folioSettledTodayCount = 0;
  let folioOpenRemaining = 0;
  for (const room of rooms) {
    const fields = readRoomFolioFields(slug, room.roomToken);
    if (!fields) continue;
    const folio = buildStayFolio(slug, room.roomToken, {
      nightlyRate: fields.nightlyRate,
      advance: fields.advance,
      discount: fields.discount,
      discountReason: fields.discountReason,
      extras: fields.extras,
      settledAt: fields.settledAt,
      settledMethod: parseFolioPayMethod(fields.settledMethod),
      splitPayments: fields.splitPayments,
      billId: fields.billId,
    });
    if (!folio) continue;
    if (folio.settledAt && Date.parse(folio.settledAt) >= todayStart) {
      folioSettledToday += folio.grandTotal;
      folioSettledTodayCount += 1;
    } else if (room.stayPhase === "active" && !folio.settled) {
      folioOpenRemaining += folio.remaining;
    }
  }

  return {
    asOf: new Date(now).toISOString(),
    occupancyPercent,
    roomsTotal,
    roomsOccupied,
    roomsVacant,
    checkInsToday,
    checkOutsToday,
    housekeepingDirty,
    housekeepingCleaning,
    housekeepingReady,
    pendingKitchen: pending.length,
    kitchenReceived: pending.filter((t) => t.kitchen === "received").length,
    kitchenPreparing: pending.filter((t) => t.kitchen === "preparing").length,
    kitchenReady: pending.filter((t) => t.kitchen === "ready").length,
    roomServiceOrdersToday: today.length,
    roomServiceSalesToday,
    roomServiceSalesTodayLabel: formatHotelRupee(roomServiceSalesToday),
    topItemsToday,
    folioSettledTodayCount,
    folioSettledToday,
    folioSettledTodayLabel: formatHotelRupee(folioSettledToday),
    folioOpenRemaining,
    folioOpenRemainingLabel: formatHotelRupee(folioOpenRemaining),
  };
}
