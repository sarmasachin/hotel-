import type { FrontDeskStatsData } from "@/lib/front-desk-stats-types";
import { formatHotelRupee } from "@/lib/demo-hotel";
import { buildHotelReports } from "@/lib/hotel-reports";
import { listKitchenTickets } from "@/lib/kitchen-orders";

function startOfDay(now: number) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function buildFrontDeskStats(slug: string, now = Date.now()): FrontDeskStatsData | null {
  const reports = buildHotelReports(slug, now);
  if (!reports) return null;
  const todayStart = startOfDay(now);
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const yesterday = listKitchenTickets(slug).filter(
    (ticket) => ticket.placedAt >= yesterdayStart && ticket.placedAt < todayStart,
  );
  const salesYesterday = yesterday.reduce((sum, ticket) => sum + ticket.total, 0);
  return {
    ordersToday: reports.roomServiceOrdersToday,
    ordersYesterday: yesterday.length,
    salesToday: reports.roomServiceSalesToday,
    salesTodayLabel: reports.roomServiceSalesTodayLabel || formatHotelRupee(reports.roomServiceSalesToday),
    salesYesterday,
    roomsOccupied: reports.roomsOccupied,
    roomsTotal: reports.roomsTotal,
    roomsVacant: reports.roomsVacant,
    occupancyPercent: reports.occupancyPercent,
    openFolioLabel: reports.folioOpenRemainingLabel,
    settledTodayLabel: reports.folioSettledTodayLabel,
    checkInsToday: reports.checkInsToday,
    checkOutsToday: reports.checkOutsToday,
    housekeepingPending: reports.housekeepingDirty + reports.housekeepingCleaning,
    housekeepingDirty: reports.housekeepingDirty,
    housekeepingCleaning: reports.housekeepingCleaning,
    housekeepingReady: reports.housekeepingReady,
    kitchenOpen: reports.pendingKitchen,
    kitchenReceived: reports.kitchenReceived,
    kitchenReady: reports.kitchenReady,
  };
}
