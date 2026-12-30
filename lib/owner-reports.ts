import { listKitchenTickets, type KitchenTicket } from "@/lib/kitchen-orders";
import type { KitchenStatus } from "@/lib/cart-storage";
import { buildOwnerAnalytics, type OwnerAnalytics } from "@/lib/owner-analytics";
import { listOwnerTables } from "@/lib/owner-tables";
import { saleAmount } from "@/lib/restaurant-bill";
import { collectedOpenSplitAmount, salesIncludingOpenSplits } from "@/lib/restaurant-split";
import { menuPhotoUrl } from "@/lib/menu-photo";

export type OwnerDishStat = {
  id: string;
  name: string;
  qty: number;
  sales: number;
  image: string;
};

export type OwnerPoint = { label: string; value: number };

export type OwnerRecentOrder = {
  id: string;
  table: string | null;
  tableLabel: string;
  address?: string;
  itemsLabel: string;
  amount: number;
  status: KitchenStatus | "cancelled";
  placedAt: number;
  paid: boolean;
  refunded: boolean;
};

export type OwnerCustomer = {
  key: string;
  name: string;
  phone: string;
  visits: number;
  spent: number;
  lastVisit: number;
};

export type OwnerStatusSlice = {
  key: "pending" | "preparing" | "ready" | "completed" | "cancelled";
  label: string;
  count: number;
  color: string;
};

export type OwnerPeriodReport = {
  orders: number;
  paidOrders: number;
  unpaidOrders: number;
  salesTotal: number;
  unpaidTotal: number;
  previousOrders: number;
  previousSales: number;
  previousCustomers: number;
  newCustomers: number;
  activeTables: number;
  tableCount: number;
  topItems: OwnerDishStat[];
  sparkOrders: number[];
  sparkSales: number[];
  sparkCustomers: number[];
};

export type OwnerReport = {
  slug: string;
  generatedAt: number;
  today: OwnerPeriodReport;
  week: OwnerPeriodReport;
  month: OwnerPeriodReport;
  all: OwnerPeriodReport;
  salesWeek: OwnerPoint[];
  salesToday: OwnerPoint[];
  salesMonth: OwnerPoint[];
  statuses: OwnerStatusSlice[];
  recentOrders: OwnerRecentOrder[];
  topWeek: OwnerDishStat[];
  openTickets: number;
  tables: { table: string; label: string; menuUrl: string; busy: boolean; openOrders: number; active: boolean }[];
  analytics: OwnerAnalytics;
  customers: OwnerCustomer[];
  unpaidBills: OwnerRecentOrder[];
  range: { from: string; to: string } | null;
  rangePeriod: OwnerPeriodReport | null;
  salesRange: OwnerPoint[];
};

function startOfDay(ms: number) {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function startOfMonth(ms: number) {
  const date = new Date(ms);
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function daysAgo(days: number) {
  return startOfDay(Date.now()) - days * 24 * 60 * 60 * 1000;
}

function restaurantTickets(slug: string) {
  return listKitchenTickets(slug).filter((ticket) => !ticket.stayId && !ticket.roomToken);
}

function liveTickets(list: KitchenTicket[]) {
  return list.filter((ticket) => ticket.cancelled !== true);
}

function parseDay(value: string | null | undefined, endOfDay: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  if (endOfDay) date.setDate(date.getDate() + 1);
  return date.getTime();
}

function customerRows(list: KitchenTicket[]): OwnerCustomer[] {
  const rows = new Map<string, OwnerCustomer>();
  for (const ticket of list) {
    const key = customerKey(ticket);
    const current = rows.get(key) || {
      key,
      name: ticket.name || "Guest",
      phone: ticket.phone || "",
      visits: 0,
      spent: 0,
      lastVisit: 0,
    };
    current.visits += 1;
    current.spent += saleAmount(ticket);
    if (ticket.placedAt >= current.lastVisit) {
      current.lastVisit = ticket.placedAt;
      current.name = ticket.name || current.name;
      current.phone = ticket.phone || current.phone;
    }
    rows.set(key, current);
  }
  return [...rows.values()].sort((a, b) => b.visits - a.visits || b.lastVisit - a.lastVisit);
}

function customerKey(ticket: KitchenTicket) {
  return ticket.phone.trim() || ticket.email.trim() || ticket.name.trim() || ticket.id;
}

function uniqueCustomers(list: KitchenTicket[]) {
  return new Set(list.map(customerKey)).size;
}

function firstSeenMap(tickets: KitchenTicket[]) {
  const first = new Map<string, number>();
  for (const ticket of tickets) {
    const key = customerKey(ticket);
    const current = first.get(key);
    if (current == null || ticket.placedAt < current) first.set(key, ticket.placedAt);
  }
  return first;
}

function newCustomerCount(tickets: KitchenTicket[], from: number, to = Number.POSITIVE_INFINITY) {
  let count = 0;
  for (const seen of firstSeenMap(tickets).values()) {
    if (seen >= from && seen < to) count += 1;
  }
  return count;
}

function dishImage(slug: string, lineId: string) {
  const itemId = lineId.split(":")[0] || lineId;
  return menuPhotoUrl(slug, itemId, `/menu/${itemId}.jpg`);
}

function dishStats(slug: string, list: KitchenTicket[]): OwnerDishStat[] {
  const counts: Record<string, OwnerDishStat> = {};
  for (const ticket of list) {
    const sold = saleAmount(ticket) > 0;
    for (const line of ticket.lines) {
      const current = counts[line.id] || {
        id: line.id,
        name: line.name,
        qty: 0,
        sales: 0,
        image: dishImage(slug, line.id),
      };
      current.qty += line.qty;
      if (sold) current.sales += line.price * line.qty;
      counts[line.id] = current;
    }
  }
  return Object.values(counts).sort((a, b) => b.qty - a.qty || b.sales - a.sales);
}

function daySeries(tickets: KitchenTicket[], days: number, pick: (list: KitchenTicket[]) => number) {
  const values: number[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const start = daysAgo(i);
    const end = start + 24 * 60 * 60 * 1000;
    values.push(pick(tickets.filter((ticket) => ticket.placedAt >= start && ticket.placedAt < end)));
  }
  return values;
}

function hourLabel(hour: number) {
  const suffix = hour >= 12 ? "PM" : "AM";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve} ${suffix}`;
}

function dayLabel(ms: number) {
  return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function summarize(
  slug: string,
  list: KitchenTicket[],
  previous: KitchenTicket[],
  allTickets: KitchenTicket[],
  from: number,
  prevFrom: number,
  prevTo: number,
): OwnerPeriodReport {
  const paid = list.filter((ticket) => ticket.paid && !ticket.refunded);
  const unpaid = list.filter((ticket) => !ticket.paid && !ticket.refunded);
  return {
    orders: list.length,
    paidOrders: paid.length,
    unpaidOrders: unpaid.length,
    salesTotal: salesIncludingOpenSplits(slug, list),
    unpaidTotal: unpaid.reduce((sum, ticket) => sum + ticket.total, 0) - collectedOpenSplitAmount(slug, unpaid.map((ticket) => ticket.id)),
    previousOrders: previous.length,
    previousSales: salesIncludingOpenSplits(slug, previous),
    previousCustomers: newCustomerCount(allTickets, prevFrom, prevTo),
    newCustomers: newCustomerCount(allTickets, from),
    activeTables: new Set(list.filter((ticket) => ticket.kitchen !== "served" && ticket.table).map((ticket) => ticket.table)).size,
    tableCount: 0,
    topItems: dishStats(slug, list).slice(0, 5),
    sparkOrders: daySeries(allTickets, 7, (day) => day.length),
    sparkSales: daySeries(allTickets, 7, (day) => salesIncludingOpenSplits(slug, day)),
    sparkCustomers: daySeries(allTickets, 7, (day) => uniqueCustomers(day)),
  };
}

function statusSlices(list: KitchenTicket[], cancelled: KitchenTicket[]): OwnerStatusSlice[] {
  const count = (status: KitchenStatus) => list.filter((ticket) => ticket.kitchen === status).length;
  return [
    { key: "pending", label: "Pending", count: count("received"), color: "#7c5cfc" },
    { key: "preparing", label: "Preparing", count: count("preparing"), color: "#f5b942" },
    { key: "ready", label: "Ready", count: count("ready"), color: "#3ecf8e" },
    { key: "completed", label: "Completed", count: count("served"), color: "#60a5fa" },
    { key: "cancelled", label: "Cancelled", count: cancelled.length, color: "#f07178" },
  ];
}

function recentOrders(list: KitchenTicket[], labels: Map<string, string>): OwnerRecentOrder[] {
  return list.slice(0, 12).map((ticket) => ({
    id: ticket.id,
    table: ticket.table,
    tableLabel: ticket.table ? labels.get(ticket.table) || ticket.tableLabel : ticket.tableLabel,
    address: ticket.address || "",
    itemsLabel: ticket.lines.map((line) => `${line.name} x${line.qty}`).join(", "),
    amount: ticket.total,
    status: ticket.cancelled ? "cancelled" : ticket.kitchen,
    placedAt: ticket.placedAt,
    paid: ticket.paid && !ticket.refunded,
    refunded: ticket.refunded === true,
  }));
}

export function buildOwnerReport(slug: string, fromDate?: string | null, toDate?: string | null): OwnerReport {
  const allRestaurant = restaurantTickets(slug);
  const tickets = liveTickets(allRestaurant);
  const now = Date.now();
  const todayStart = startOfDay(now);
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const weekStart = daysAgo(6);
  const prevWeekStart = daysAgo(13);
  const monthStart = startOfMonth(now);
  const prevMonthStartDate = new Date(monthStart);
  prevMonthStartDate.setMonth(prevMonthStartDate.getMonth() - 1);
  const prevMonthStart = prevMonthStartDate.getTime();

  const today = tickets.filter((ticket) => ticket.placedAt >= todayStart);
  const yesterday = tickets.filter((ticket) => ticket.placedAt >= yesterdayStart && ticket.placedAt < todayStart);
  const week = tickets.filter((ticket) => ticket.placedAt >= weekStart);
  const prevWeek = tickets.filter((ticket) => ticket.placedAt >= prevWeekStart && ticket.placedAt < weekStart);
  const month = tickets.filter((ticket) => ticket.placedAt >= monthStart);
  const prevMonth = tickets.filter((ticket) => ticket.placedAt >= prevMonthStart && ticket.placedAt < monthStart);

  const salesWeek: OwnerPoint[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const start = daysAgo(i);
    const end = start + 24 * 60 * 60 * 1000;
    salesWeek.push({ label: dayLabel(start), value: salesIncludingOpenSplits(slug, tickets.filter((ticket) => ticket.placedAt >= start && ticket.placedAt < end)) });
  }

  const salesToday: OwnerPoint[] = [];
  for (let hour = 10; hour <= 22; hour += 2) {
    const value = salesIncludingOpenSplits(slug, today.filter((ticket) => {
      const h = new Date(ticket.placedAt).getHours();
      return h >= hour && h < hour + 2;
    }));
    salesToday.push({ label: hourLabel(hour), value });
  }

  const salesMonth: OwnerPoint[] = [];
  const monthDays = new Date(now).getDate();
  for (let day = 1; day <= monthDays; day += 1) {
    const start = new Date(now);
    start.setDate(day);
    start.setHours(0, 0, 0, 0);
    const end = start.getTime() + 24 * 60 * 60 * 1000;
    salesMonth.push({ label: String(day), value: salesIncludingOpenSplits(slug, tickets.filter((ticket) => ticket.placedAt >= start.getTime() && ticket.placedAt < end)) });
  }

  const busyTables = new Map<string, number>();
  for (const ticket of today) {
    if (!ticket.table || ticket.kitchen === "served") continue;
    busyTables.set(ticket.table, (busyTables.get(ticket.table) || 0) + 1);
  }

  const ownerTables = listOwnerTables(slug);
  const tableLabels = new Map(ownerTables.map((table) => [table.id, table.label]));
  const fromMs = parseDay(fromDate, false);
  const toMs = parseDay(toDate, true);
  const rangeActive = fromMs != null && toMs != null && fromMs < toMs;
  const rangeTickets = rangeActive ? tickets.filter((ticket) => ticket.placedAt >= fromMs && ticket.placedAt < toMs) : [];
  const rangeSpan = rangeActive ? toMs - fromMs : 0;
  const prevRange = rangeActive
    ? tickets.filter((ticket) => ticket.placedAt >= fromMs - rangeSpan && ticket.placedAt < fromMs)
    : [];
  const salesRange: OwnerPoint[] = [];
  if (rangeActive) {
    for (let start = fromMs; start < toMs; start += 24 * 60 * 60 * 1000) {
      const end = Math.min(toMs, start + 24 * 60 * 60 * 1000);
      salesRange.push({ label: dayLabel(start), value: salesIncludingOpenSplits(slug, rangeTickets.filter((ticket) => ticket.placedAt >= start && ticket.placedAt < end)) });
    }
  }

  const stamp = (period: OwnerPeriodReport): OwnerPeriodReport => ({ ...period, tableCount: ownerTables.length });
  const cancelledToday = allRestaurant.filter((ticket) => ticket.cancelled && ticket.placedAt >= todayStart);

  return {
    slug,
    generatedAt: now,
    today: stamp(summarize(slug, today, yesterday, tickets, todayStart, yesterdayStart, todayStart)),
    week: stamp(summarize(slug, week, prevWeek, tickets, weekStart, prevWeekStart, weekStart)),
    month: stamp(summarize(slug, month, prevMonth, tickets, monthStart, prevMonthStart, monthStart)),
    all: stamp(summarize(slug, tickets, [], tickets, 0, 0, 0)),
    salesWeek,
    salesToday,
    salesMonth,
    statuses: statusSlices(today, cancelledToday),
    recentOrders: recentOrders(allRestaurant, tableLabels),
    topWeek: dishStats(slug, rangeActive ? rangeTickets : week).slice(0, 5),
    openTickets: today.filter((ticket) => ticket.kitchen !== "served").length,
    tables: ownerTables.map((table) => ({
      table: table.id,
      label: table.label,
      menuUrl: `/${slug}?table=${encodeURIComponent(table.id)}`,
      busy: busyTables.has(table.id),
      openOrders: busyTables.get(table.id) || 0,
      active: table.active !== false,
    })),
    analytics: buildOwnerAnalytics(
      slug,
      tickets,
      rangeActive ? rangeTickets : week,
      rangeActive ? prevRange : prevWeek,
      rangeActive ? fromMs : weekStart,
      rangeActive ? fromMs - rangeSpan : prevWeekStart,
      rangeActive ? toMs : Date.now() + 1,
      rangeActive && fromDate && toDate ? `${fromDate} to ${toDate}` : "this week",
    ),
    customers: customerRows(tickets),
    unpaidBills: recentOrders(
      tickets.filter((ticket) => !ticket.paid),
      tableLabels,
    ).slice(0, 8),
    range: rangeActive && fromDate && toDate ? { from: fromDate, to: toDate } : null,
    rangePeriod: rangeActive ? stamp(summarize(slug, rangeTickets, prevRange, tickets, fromMs, fromMs - rangeSpan, fromMs)) : null,
    salesRange,
  };
}

export { ownerStatusLabel } from "@/lib/owner-status";
