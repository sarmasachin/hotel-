import { listHotelBillHistory } from "@/lib/hotel-bill-history";
import { listHotelGuests } from "@/lib/hotel-guests";
import { buildHotelOwnerDesk } from "@/lib/hotel-owner-desk";
import { listHotelRoomRequests } from "@/lib/hotel-room-requests";
import { listFrontDeskRooms } from "@/lib/hotel-store";
import { getStayPhase } from "@/lib/hotel-stay";
import { listKitchenTickets } from "@/lib/kitchen-orders";
import type {
  ExecutiveDayPoint,
  ExecutiveRange,
  HotelExecutiveData,
} from "@/lib/hotel-executive-types";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function istDateKey(ms: number) {
  const d = new Date(ms + IST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function istHour(ms: number) {
  return new Date(ms + IST_OFFSET_MS).getUTCHours();
}

function addDays(dateKey: string, delta: number) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function shortLabel(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function hourLabel(hour: number) {
  const suffix = hour >= 12 ? "PM" : "AM";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve} ${suffix}`;
}

function resolveRange(raw: string, now: number): { range: ExecutiveRange; from: string; to: string; periodDays: number } {
  const today = istDateKey(now);
  if (raw === "30d") {
    return { range: "30d", from: addDays(today, -29), to: today, periodDays: 30 };
  }
  if (raw === "month") {
    const from = `${today.slice(0, 7)}-01`;
    const dayNum = Math.max(1, Number(today.slice(8, 10)) || 1);
    return { range: "month", from, to: today, periodDays: dayNum };
  }
  return { range: "7d", from: addDays(today, -6), to: today, periodDays: 7 };
}

export function buildHotelExecutiveData(
  slug: string,
  rangeRaw = "7d",
  now = Date.now(),
): HotelExecutiveData | null {
  const property = listFrontDeskRooms(slug);
  if (!property) return null;

  const { range, from, to, periodDays } = resolveRange(rangeRaw, now);
  const todayKey = istDateKey(now);
  const totalRooms = Math.max(0, property.rooms.length);
  const activeRooms = property.rooms.filter((r) => getStayPhase(r, now) === "active").length;
  const dirtyRooms = property.rooms.filter((r) => (r.housekeeping || "ready") !== "ready").length;
  const occupancyPercent = totalRooms > 0 ? Math.round((activeRooms / totalRooms) * 100) : 0;

  const bills = listHotelBillHistory(slug, { from, to, limit: 500 });
  const allTickets = listKitchenTickets(slug);
  const liveTickets = allTickets.filter((t) => {
    if (t.cancelled || t.refunded) return false;
    const d = istDateKey(t.placedAt);
    return d >= from && d <= to;
  });

  // Daily trend buckets across every calendar day in range (no gaps!)
  const dayMap = new Map<string, ExecutiveDayPoint>();
  for (let i = 0; i < periodDays; i += 1) {
    const date = addDays(from, i);
    dayMap.set(date, {
      date,
      label: periodDays > 10 ? date.slice(8, 10) : shortLabel(date),
      roomRevenue: 0,
      roomServiceRevenue: 0,
      totalRevenue: 0,
      orders: 0,
    });
  }

  let roomRevenue = 0;
  let gstCollected = 0;
  let discountTotal = 0;
  let nightsSold = 0;
  const payments = { cash: 0, upi: 0, card: 0, total: 0 };

  let todayRoomSettled = 0;
  let todayRoomOnly = 0;
  let todayGst = 0;
  let todayCash = 0;
  let todayUpi = 0;
  let todayCard = 0;

  const addPayment = (method: string, amount: number, isToday: boolean) => {
    const amt = Math.max(0, Math.round(amount || 0));
    if (method === "cash") {
      payments.cash += amt;
      if (isToday) todayCash += amt;
    } else if (method === "upi") {
      payments.upi += amt;
      if (isToday) todayUpi += amt;
    } else if (method === "card") {
      payments.card += amt;
      if (isToday) todayCard += amt;
    }
  };

  for (const bill of bills) {
    const d = istDateKey(Date.parse(bill.settledAt));
    const isToday = d === todayKey;
    const netRoom = Math.round(bill.grandTotal || 0);
    // Avoid double-counting room-service tickets already inside a settled room bill:
    // Room revenue KPI tracks room charge + extras (net of discount proportionally when needed),
    // while roomServiceRevenue tracks standalone/kitchen ticket totals.
    const roomOnlyPart = Math.max(0, Math.round((bill.roomCharge || 0) + (bill.extrasTotal || 0) - (bill.discount || 0)));
    roomRevenue += roomOnlyPart;
    gstCollected += Math.round(bill.tax || 0);
    discountTotal += Math.round(bill.discount || 0);
    nightsSold += Math.max(1, Math.round(bill.nights || 1));

    const bucket = dayMap.get(d);
    if (bucket) {
      bucket.roomRevenue += roomOnlyPart;
      bucket.totalRevenue += roomOnlyPart;
    }
    if (isToday) {
      todayRoomSettled += netRoom;
      todayRoomOnly += roomOnlyPart;
      todayGst += Math.round(bill.tax || 0);
    }

    if (Array.isArray(bill.splitPayments) && bill.splitPayments.length > 0) {
      for (const part of bill.splitPayments) addPayment(part.method, part.amount, isToday);
    } else {
      const m = String(bill.settledMethod || "").toLowerCase();
      addPayment(m, Math.max(0, netRoom - Math.round(bill.advance || 0)), isToday);
    }
  }

  let roomServiceRevenue = 0;
  let todayRsSales = 0;
  const itemMap = new Map<string, { name: string; qty: number; sales: number }>();
  const hourCounts = Array.from({ length: 24 }, () => 0);

  for (const t of liveTickets) {
    const d = istDateKey(t.placedAt);
    const total = Math.round(t.total || 0);
    roomServiceRevenue += total;
    if (d === todayKey) todayRsSales += total;
    const bucket = dayMap.get(d);
    if (bucket) {
      bucket.roomServiceRevenue += total;
      bucket.totalRevenue += total;
      bucket.orders += 1;
    }
    hourCounts[istHour(t.placedAt)] += 1;
    for (const line of t.lines) {
      const cur = itemMap.get(line.name) || { name: line.name, qty: 0, sales: 0 };
      cur.qty += line.qty;
      cur.sales += Math.round(line.price * line.qty);
      itemMap.set(line.name, cur);
    }
    if (t.paid && !t.stayId && !t.roomToken && t.paidBy !== "room-folio") {
      const method = String(t.paidMethod || "").toLowerCase();
      const paidDate = istDateKey(t.paidAt || t.placedAt);
      addPayment(method === "online" ? "upi" : method, total, paidDate === todayKey);
    }
  }
  payments.total = payments.cash + payments.upi + payments.card;

  const totalRevenue = roomRevenue + roomServiceRevenue + gstCollected;
  const adr = nightsSold > 0 ? Math.round(roomRevenue / nightsSold) : 0;
  const revpar = totalRooms > 0 && periodDays > 0 ? Math.round(roomRevenue / (totalRooms * periodDays)) : 0;

  const guests = listHotelGuests(slug);
  const totalGuestsCount = guests.length;
  const repeatGuestsCount = guests.filter((g) => g.repeat).length;
  const repeatGuestPercent = totalGuestsCount > 0 ? Math.round((repeatGuestsCount / totalGuestsCount) * 100) : 0;

  const topGuests = guests.slice(0, 5).map((g) => ({
    key: g.key,
    name: g.name,
    phone: g.phone,
    totalStays: g.totalStays,
    totalSpent: g.totalSpent,
    repeat: g.repeat,
    lastRoom: g.lastRoom,
  }));

  const topRaw = [...itemMap.values()].sort((a, b) => b.sales - a.sales || b.qty - a.qty).slice(0, 5);
  const topItems = topRaw.map((item) => ({
    ...item,
    sharePercent: roomServiceRevenue > 0 ? Math.round((item.sales / roomServiceRevenue) * 100) : 0,
  }));

  const peakHours = hourCounts.map((value, hour) => ({
    label: hour % 3 === 0 ? hourLabel(hour) : "",
    value,
  }));
  let peakIdx = 0;
  for (let i = 1; i < hourCounts.length; i += 1) {
    if (hourCounts[i] > hourCounts[peakIdx]) peakIdx = i;
  }

  const todayAllTickets = allTickets.filter((t) => istDateKey(t.placedAt) === todayKey);
  const todayLive = todayAllTickets.filter((t) => !t.cancelled && !t.refunded);
  const statusCount = (status: string) => todayLive.filter((t) => t.kitchen === status).length;
  const cancelledToday = todayAllTickets.filter((t) => t.cancelled || t.refunded).length;
  const openKitchen = allTickets.filter(
    (t) => !t.cancelled && !t.refunded && (t.kitchen === "received" || t.kitchen === "preparing" || t.kitchen === "ready"),
  ).length;

  const openRequests = listHotelRoomRequests(slug).filter((r) => r.status === "open").length;
  const desk = buildHotelOwnerDesk(slug, now);
  const openFolio = (desk?.bills || [])
    .filter((b) => b.stayPhase === "active" && !b.settled)
    .reduce((sum, b) => sum + Math.round(b.remaining || 0), 0);

  return {
    range,
    from,
    to,
    periodDays,
    totalRooms,
    totalRevenue,
    roomRevenue,
    roomServiceRevenue,
    gstCollected,
    discountTotal,
    billsCount: bills.length,
    nightsSold,
    adr,
    revpar,
    payments,
    repeatGuestsCount,
    totalGuestsCount,
    repeatGuestPercent,
    dailyTrend: [...dayMap.values()],
    peakHours,
    peakLabel: hourCounts[peakIdx] > 0 ? hourLabel(peakIdx) : "",
    peakOrders: hourCounts[peakIdx],
    statusSlices: [
      { key: "pending", label: "Pending", count: statusCount("received"), color: "#6366f1" },
      { key: "preparing", label: "Preparing", count: statusCount("preparing"), color: "#f59e0b" },
      { key: "ready", label: "Ready", count: statusCount("ready"), color: "#10b981" },
      { key: "completed", label: "Served", count: statusCount("served"), color: "#3b82f6" },
      { key: "cancelled", label: "Cancelled", count: cancelledToday, color: "#ef4444" },
    ],
    topItems,
    topGuests,
    today: {
      date: todayKey,
      totalRevenue: todayRoomOnly + todayRsSales + todayGst,
      roomSettled: todayRoomSettled,
      roomServiceSales: todayRsSales,
      openFolio,
      cash: todayCash,
      upi: todayUpi,
      card: todayCard,
      arrivals: desk?.arrivals.length || 0,
      departures: desk?.departures.length || 0,
      dirtyRooms,
      openRequests,
      openKitchen,
      activeRooms,
      totalRooms,
      occupancyPercent,
    },
  };
}
