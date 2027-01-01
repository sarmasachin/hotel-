import { readRoomFolioFields } from "@/lib/hotel-folio-ops";
import { listFrontDeskRooms } from "@/lib/hotel-store";
import { listHotelSheet } from "@/lib/hotel-bookings";
import { isoToDateKey, istDateKey } from "@/lib/hotel-booking-dates";
import { buildStayFolio, parseFolioPayMethod, toPublicFolio } from "@/lib/hotel-folio";
import { formatHotelRupee, maskEmail, maskGuestName } from "@/lib/hotel-room-view";
import { getStayPhase } from "@/lib/hotel-stay";
import { listKitchenTickets } from "@/lib/kitchen-orders";
import { hotelRoomRequestLabel, listHotelRoomRequests } from "@/lib/hotel-room-requests";

export type HotelDeskArrival = {
  bookingId: string;
  roomToken: string;
  roomLabel: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  checkIn: string;
  checkOut: string;
  persons: number;
  bookingSource: "direct" | "travel_agent";
  agentName: string;
  manualRate: number;
  housekeeping: string;
  roomBusy: boolean;
  canCheckIn: boolean;
  blockReason: string;
};

export type HotelDeskDeparture = {
  roomToken: string;
  roomLabel: string;
  guestNameMasked: string;
  checkOutAt: string;
};

export type HotelBillRow = {
  roomToken: string;
  roomLabel: string;
  stayPhase: string;
  guestNameMasked: string;
  grandTotal: number;
  grandTotalLabel: string;
  remaining: number;
  remainingLabel: string;
  settled: boolean;
  settledAt: string | null;
  settledToday: boolean;
};

export type HotelOwnerDesk = {
  today: string;
  arrivals: HotelDeskArrival[];
  departures: HotelDeskDeparture[];
  bills: HotelBillRow[];
  openRequestsCount: number;
  alerts: { id: string; text: string; tab: "orders" | "stays" | "sheet" | "bills" | "requests" }[];
};

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function startOfDay(now: number) {
  const ist = new Date(now + IST_OFFSET_MS);
  return Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST_OFFSET_MS;
}

export function buildHotelOwnerDesk(slug: string, now = Date.now()): HotelOwnerDesk | null {
  const sheet = listHotelSheet(slug);
  const property = listFrontDeskRooms(slug);
  if (!sheet || !property) return null;
  const today = istDateKey(now);
  const todayStart = startOfDay(now);

  const arrivals: HotelDeskArrival[] = sheet.bookings
    .filter((booking) => booking.checkIn <= today && booking.checkOut > today)
    .map((booking) => {
      const room = sheet.rooms.find((entry) => entry.roomToken === booking.roomToken);
      const roomBusy = room?.stayPhase === "active";
      const housekeeping = room?.housekeeping || "ready";
      let blockReason = "";
      if (roomBusy) blockReason = "Room still occupied";
      else if (housekeeping !== "ready") blockReason = "Housekeeping not Ready";
      return {
        bookingId: booking.id,
        roomToken: booking.roomToken,
        roomLabel: booking.roomLabel,
        guestName: booking.guestName,
        guestPhone: booking.guestPhone,
        guestEmail: booking.guestEmail || "",
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        persons: booking.persons,
        bookingSource: booking.bookingSource,
        agentName: booking.agentName,
        manualRate: booking.manualRate,
        housekeeping,
        roomBusy,
        canCheckIn: !blockReason,
        blockReason,
      };
    });

  const departures: HotelDeskDeparture[] = property.rooms
    .filter((room) => getStayPhase(room, now) === "active" && isoToDateKey(room.checkOutAt) === today)
    .map((room) => ({
      roomToken: room.roomToken,
      roomLabel: room.roomLabel,
      guestNameMasked: room.guestNameMasked,
      checkOutAt: room.checkOutAt,
    }));

  const bills: HotelBillRow[] = property.rooms.map((room) => {
    const fields = readRoomFolioFields(slug, room.roomToken);
    const stayPhase = getStayPhase(room, now);
    const folio =
      fields &&
      buildStayFolio(slug, room.roomToken, {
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
    const publicFolio = folio
      ? toPublicFolio(folio, {
          guestNameMasked: maskGuestName(folio.guestName),
          guestEmailMasked: maskEmail(folio.guestEmail),
        })
      : null;
    const settledAt = publicFolio?.settledAt || null;
    const settledToday = Boolean(settledAt && Date.parse(settledAt) >= todayStart);
    const showLive = stayPhase === "active" || settledToday;
    return {
      roomToken: room.roomToken,
      roomLabel: room.roomLabel,
      stayPhase,
      guestNameMasked: room.guestNameMasked,
      grandTotal: showLive ? publicFolio?.grandTotal || 0 : 0,
      grandTotalLabel: showLive ? publicFolio?.grandTotalLabel || formatHotelRupee(0) : "—",
      remaining: stayPhase === "active" && publicFolio && !publicFolio.settled ? publicFolio.remaining : 0,
      remainingLabel:
        stayPhase === "active" && publicFolio && !publicFolio.settled
          ? publicFolio.remainingLabel
          : settledToday
            ? "Settled"
            : "—",
      settled: Boolean(publicFolio?.settled),
      settledAt,
      settledToday,
    };
  });

  const alerts: HotelOwnerDesk["alerts"] = [];
  const openOrders = listKitchenTickets(slug).filter(
    (ticket) => ticket.kitchen === "received" || ticket.kitchen === "preparing" || ticket.kitchen === "ready",
  );
  if (openOrders.length > 0) {
    alerts.push({
      id: "orders",
      text: `${openOrders.length} kitchen / dining order(s) still open`,
      tab: "orders",
    });
  }
  const openRequests = listHotelRoomRequests(slug).filter((row) => row.status === "open");
  if (openRequests.length > 0) {
    const sample = openRequests[0];
    const extra = openRequests.length > 1 ? ` (+${openRequests.length - 1} more)` : "";
    alerts.push({
      id: "requests",
      text: `${sample.roomLabel} request · ${hotelRoomRequestLabel(sample.kind)}${extra}`,
      tab: "requests",
    });
  }
  for (const room of property.rooms) {
    const status = room.housekeeping || "ready";
    if (status === "dirty" || status === "cleaning") {
      alerts.push({
        id: `hk-${room.roomToken}`,
        text: `${room.roomLabel} housekeeping is ${status}`,
        tab: "stays",
      });
    }
  }
  for (const arrival of arrivals) {
    alerts.push({
      id: `arr-${arrival.bookingId}`,
      text: `${arrival.roomLabel} arrival · ${arrival.guestName}${arrival.canCheckIn ? "" : ` · ${arrival.blockReason}`}`,
      tab: "sheet",
    });
  }
  for (const departure of departures) {
    alerts.push({
      id: `dep-${departure.roomToken}`,
      text: `${departure.roomLabel} checkout today · ${departure.guestNameMasked}`,
      tab: "stays",
    });
  }
  for (const bill of bills) {
    if (bill.stayPhase === "active" && !bill.settled) {
      alerts.push({
        id: `bill-${bill.roomToken}`,
        text: `${bill.roomLabel} bill open · ${bill.remainingLabel}`,
        tab: "bills",
      });
    }
  }

  return { today, arrivals, departures, bills, openRequestsCount: openRequests.length, alerts };
}

export function buildHotelRoomRevenue(slug: string, now = Date.now()) {
  const desk = buildHotelOwnerDesk(slug, now);
  if (!desk) return null;
  const active = desk.bills.filter((bill) => bill.stayPhase === "active");
  const roomCharges = active.reduce((sum, bill) => sum + bill.grandTotal, 0);
  const openRemaining = active.reduce((sum, bill) => sum + bill.remaining, 0);
  const settledToday = desk.bills.filter((bill) => bill.settledToday);
  const settledTotal = settledToday.reduce((sum, bill) => sum + bill.grandTotal, 0);
  return {
    activeStays: active.length,
    activeBillTotal: roomCharges,
    activeBillTotalLabel: formatHotelRupee(roomCharges),
    openRemaining,
    openRemainingLabel: formatHotelRupee(openRemaining),
    settledTodayCount: settledToday.length,
    settledTodayTotal: settledTotal,
    settledTodayLabel: formatHotelRupee(settledTotal),
    rooms: active.map((bill) => ({
      roomLabel: bill.roomLabel,
      guestNameMasked: bill.guestNameMasked,
      grandTotalLabel: bill.grandTotalLabel,
      remainingLabel: bill.remainingLabel,
    })),
  };
}
