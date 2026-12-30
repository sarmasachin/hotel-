import { listFrontDeskRooms } from "@/lib/hotel-store";
import { buildHotelOwnerAnalytics } from "@/lib/hotel-owner-analytics";
import { buildHotelReports } from "@/lib/hotel-reports";
import { buildHotelOwnerDesk, buildHotelRoomRevenue } from "@/lib/hotel-owner-desk";
import { getStayPhase } from "@/lib/hotel-stay";

/** Owner overview payload — Point 5 reports folded into summary. */
export function buildHotelOwnerSummary(slug: string) {
  const property = listFrontDeskRooms(slug);
  if (!property) return null;

  const reports = buildHotelReports(slug);
  if (!reports) return null;
  const analytics = buildHotelOwnerAnalytics(slug);
  const desk = buildHotelOwnerDesk(slug);
  const revenue = buildHotelRoomRevenue(slug);
  if (!desk || !revenue) return null;

  const rooms = property.rooms.map((room) => ({
    ...room,
    stayPhase: getStayPhase(room),
  }));
  const active = rooms.filter((r) => r.stayPhase === "active").length;
  const ended = rooms.length - active;

  return {
    hotel: {
      slug: property.slug,
      name: property.name,
      reception: property.reception,
    },
    rooms: {
      total: rooms.length,
      active,
      ended,
      dirty: reports.housekeepingDirty,
      cleaning: reports.housekeepingCleaning,
      ready: reports.housekeepingReady,
      vacant: reports.roomsVacant,
      occupancyPercent: reports.occupancyPercent,
      checkInsToday: reports.checkInsToday,
      checkOutsToday: reports.checkOutsToday,
    },
    orders: {
      open: reports.pendingKitchen,
      received: reports.kitchenReceived,
      preparing: reports.kitchenPreparing,
      ready: reports.kitchenReady,
      todayCount: reports.roomServiceOrdersToday,
      todaySales: reports.roomServiceSalesToday,
      todaySalesLabel: reports.roomServiceSalesTodayLabel,
      topItems: reports.topItemsToday.slice(0, 5),
    },
    folio: {
      settledTodayCount: reports.folioSettledTodayCount,
      settledToday: reports.folioSettledToday,
      settledTodayLabel: reports.folioSettledTodayLabel,
      openRemaining: reports.folioOpenRemaining,
      openRemainingLabel: reports.folioOpenRemainingLabel,
    },
    reports,
    analytics,
    desk,
    revenue,
  };
}
