import { listKitchenTickets, type KitchenTicket } from "@/lib/kitchen-orders";

export type HotelPoint = { label: string; value: number };

export type HotelStatusSlice = {
  key: "pending" | "preparing" | "ready" | "completed" | "cancelled";
  label: string;
  count: number;
  color: string;
};

export type HotelRecentOrder = {
  id: string;
  roomLabel: string;
  itemsLabel: string;
  amount: number;
  status: string;
  placedAt: number;
};

export type HotelOwnerAnalytics = {
  ordersToday: number;
  ordersYesterday: number;
  salesToday: number;
  salesYesterday: number;
  weekOrders: number;
  weekSales: number;
  monthOrders: number;
  monthSales: number;
  sparkOrders: number[];
  sparkSales: number[];
  salesTodayHours: HotelPoint[];
  salesWeek: HotelPoint[];
  salesMonth: HotelPoint[];
  ordersWeek: HotelPoint[];
  statuses: HotelStatusSlice[];
  recentOrders: HotelRecentOrder[];
  topWeek: { name: string; qty: number; sales: number }[];
  peakHours: HotelPoint[];
  peakLabel: string;
  peakOrders: number;
};

function startOfDay(now: number) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function daysAgo(days: number, now: number) {
  return startOfDay(now) - days * 24 * 60 * 60 * 1000;
}

function dayLabel(ms: number) {
  return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function hourLabel(hour: number) {
  const suffix = hour >= 12 ? "PM" : "AM";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve} ${suffix}`;
}

function liveTickets(slug: string) {
  return listKitchenTickets(slug).filter((ticket) => !ticket.cancelled && !ticket.refunded);
}

function salesOf(list: KitchenTicket[]) {
  return list.reduce((sum, ticket) => sum + ticket.total, 0);
}

function series(tickets: KitchenTicket[], days: number, now: number, pick: (list: KitchenTicket[]) => number) {
  const values: number[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const start = daysAgo(i, now);
    const end = start + 24 * 60 * 60 * 1000;
    values.push(pick(tickets.filter((ticket) => ticket.placedAt >= start && ticket.placedAt < end)));
  }
  return values;
}

export function buildHotelOwnerAnalytics(slug: string, now = Date.now()): HotelOwnerAnalytics {
  const tickets = liveTickets(slug);
  const todayStart = startOfDay(now);
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const weekStart = daysAgo(6, now);
  const monthStartDate = new Date(now);
  monthStartDate.setDate(1);
  monthStartDate.setHours(0, 0, 0, 0);
  const monthStart = monthStartDate.getTime();

  const today = tickets.filter((ticket) => ticket.placedAt >= todayStart);
  const yesterday = tickets.filter((ticket) => ticket.placedAt >= yesterdayStart && ticket.placedAt < todayStart);
  const week = tickets.filter((ticket) => ticket.placedAt >= weekStart);
  const month = tickets.filter((ticket) => ticket.placedAt >= monthStart);

  const salesWeek: HotelPoint[] = [];
  const ordersWeek: HotelPoint[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const start = daysAgo(i, now);
    const end = start + 24 * 60 * 60 * 1000;
    const day = tickets.filter((ticket) => ticket.placedAt >= start && ticket.placedAt < end);
    salesWeek.push({ label: dayLabel(start), value: salesOf(day) });
    ordersWeek.push({ label: dayLabel(start), value: day.length });
  }

  const salesTodayHours: HotelPoint[] = [];
  for (let hour = 10; hour <= 22; hour += 2) {
    const value = today
      .filter((ticket) => {
        const current = new Date(ticket.placedAt).getHours();
        return current >= hour && current < hour + 2;
      })
      .reduce((sum, ticket) => sum + ticket.total, 0);
    salesTodayHours.push({ label: hourLabel(hour), value });
  }

  const salesMonth: HotelPoint[] = [];
  const monthDays = new Date(now).getDate();
  for (let day = 1; day <= monthDays; day += 1) {
    const start = new Date(now);
    start.setDate(day);
    start.setHours(0, 0, 0, 0);
    const end = start.getTime() + 24 * 60 * 60 * 1000;
    const value = tickets
      .filter((ticket) => ticket.placedAt >= start.getTime() && ticket.placedAt < end)
      .reduce((sum, ticket) => sum + ticket.total, 0);
    salesMonth.push({ label: String(day), value });
  }

  const cancelledToday = listKitchenTickets(slug).filter(
    (ticket) => ticket.placedAt >= todayStart && (ticket.cancelled || ticket.refunded),
  );
  const count = (status: KitchenTicket["kitchen"]) => today.filter((ticket) => ticket.kitchen === status).length;

  const topMap = new Map<string, { name: string; qty: number; sales: number }>();
  for (const ticket of week) {
    for (const line of ticket.lines) {
      const current = topMap.get(line.name) || { name: line.name, qty: 0, sales: 0 };
      current.qty += line.qty;
      current.sales += line.price * line.qty;
      topMap.set(line.name, current);
    }
  }

  const peakHours: HotelPoint[] = [];
  for (let hour = 0; hour < 24; hour += 1) {
    peakHours.push({
      label: hour % 3 === 0 ? hourLabel(hour) : "",
      value: week.filter((ticket) => new Date(ticket.placedAt).getHours() === hour).length,
    });
  }
  const peak = peakHours.reduce((best, point) => (point.value > best.value ? point : best), peakHours[0]);
  const peakHour = peakHours.findIndex((point) => point === peak);

  return {
    ordersToday: today.length,
    ordersYesterday: yesterday.length,
    salesToday: salesOf(today),
    salesYesterday: salesOf(yesterday),
    weekOrders: week.length,
    weekSales: salesOf(week),
    monthOrders: month.length,
    monthSales: salesOf(month),
    sparkOrders: series(tickets, 7, now, (list) => list.length),
    sparkSales: series(tickets, 7, now, salesOf),
    salesTodayHours,
    salesWeek,
    salesMonth,
    ordersWeek,
    statuses: [
      { key: "pending", label: "Pending", count: count("received"), color: "#7c5cfc" },
      { key: "preparing", label: "Preparing", count: count("preparing"), color: "#f5b942" },
      { key: "ready", label: "Ready", count: count("ready"), color: "#3ecf8e" },
      { key: "completed", label: "Completed", count: count("served"), color: "#60a5fa" },
      { key: "cancelled", label: "Cancelled", count: cancelledToday.length, color: "#f07178" },
    ],
    recentOrders: tickets.slice(0, 8).map((ticket) => ({
      id: ticket.id,
      roomLabel: ticket.tableLabel,
      itemsLabel: ticket.lines.map((line) => `${line.name} x${line.qty}`).join(", "),
      amount: ticket.total,
      status: ticket.kitchen,
      placedAt: ticket.placedAt,
    })),
    topWeek: [...topMap.values()].sort((a, b) => b.qty - a.qty || b.sales - a.sales).slice(0, 5),
    peakHours,
    peakLabel: peakHour >= 0 ? hourLabel(peakHour) : "",
    peakOrders: peak?.value || 0,
  };
}
