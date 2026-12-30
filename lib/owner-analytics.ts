import type { KitchenTicket } from "@/lib/kitchen-orders";
import { listQrScans } from "@/lib/owner-scans";
import type { OwnerPoint, OwnerStatusSlice } from "@/lib/owner-reports";
import { saleAmount } from "@/lib/restaurant-bill";
import { collectedOpenSplitAmount } from "@/lib/restaurant-split";

export type OwnerSourceSlice = {
  key: string;
  label: string;
  count: number;
  pct: number;
  color: string;
};

export type OwnerValueSlice = {
  key: string;
  label: string;
  count: number;
  pct: number;
  color: string;
};

export type OwnerExportRow = {
  id: string;
  table: string;
  items: string;
  amount: number;
  collected: number;
  paid: boolean;
  status: string;
  placedAt: number;
};

export type OwnerAnalytics = {
  scanRate: number | null;
  previousScanRate: number | null;
  scans: number;
  previousScans: number;
  averageOrderValue: number;
  previousAverageOrderValue: number;
  returningCustomers: number;
  previousReturningCustomers: number;
  repeatOrderRate: number;
  previousRepeatOrderRate: number;
  peakLabel: string;
  peakOrders: number;
  sparkScans: number[];
  sparkAov: number[];
  sparkReturning: number[];
  sparkRepeat: number[];
  ordersWeek: OwnerPoint[];
  peakHours: OwnerPoint[];
  sources: OwnerSourceSlice[];
  valueBuckets: OwnerValueSlice[];
  insights: string[];
  exportRows: OwnerExportRow[];
};

function customerKey(ticket: KitchenTicket) {
  return ticket.phone.trim() || ticket.email.trim() || ticket.name.trim() || ticket.id;
}

function dayLabel(ms: number) {
  return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function hourLabel(hour: number) {
  const suffix = hour >= 12 ? "PM" : "AM";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve} ${suffix}`;
}

function startOfDay(ms: number) {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function daysAgo(days: number) {
  return startOfDay(Date.now()) - days * 24 * 60 * 60 * 1000;
}

function averageValue(list: KitchenTicket[]) {
  if (list.length === 0) return 0;
  const paid = list.filter((ticket) => ticket.paid && !ticket.refunded);
  if (paid.length === 0) return 0;
  return Math.round(paid.reduce((sum, ticket) => sum + ticket.total, 0) / paid.length);
}

function scanRate(orders: number, scans: number) {
  if (scans <= 0) return null;
  return Math.min(100, Math.round((orders / scans) * 1000) / 10);
}

function isDeliveryTicket(ticket: KitchenTicket) {
  return ticket.channel === "delivery" || ticket.tableLabel === "Delivery";
}

function isTakeawayTicket(ticket: KitchenTicket) {
  if (isDeliveryTicket(ticket)) return false;
  return ticket.channel === "takeaway" || !ticket.table;
}

function returningCount(period: KitchenTicket[], all: KitchenTicket[], from: number) {
  const first = new Map<string, number>();
  for (const ticket of all) {
    const key = customerKey(ticket);
    const seen = first.get(key);
    if (seen == null || ticket.placedAt < seen) first.set(key, ticket.placedAt);
  }
  const keys = new Set(period.map(customerKey));
  let count = 0;
  for (const key of keys) {
    if ((first.get(key) || 0) < from) count += 1;
  }
  return count;
}

function repeatRate(list: KitchenTicket[]) {
  const counts = new Map<string, number>();
  for (const ticket of list) {
    const key = customerKey(ticket);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  if (counts.size === 0) return 0;
  const repeat = [...counts.values()].filter((count) => count > 1).length;
  return Math.round((repeat / counts.size) * 1000) / 10;
}

function pct(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

export function buildOwnerAnalytics(
  slug: string,
  tickets: KitchenTicket[],
  week: KitchenTicket[],
  prevWeek: KitchenTicket[],
  weekStart: number,
  prevWeekStart: number,
  weekEnd = Date.now() + 1,
  periodName = "this week",
): OwnerAnalytics {
  const previousName = periodName === "this week" ? "last week" : "the previous dates";
  const scans = listQrScans(slug);
  const weekScans = scans.filter((scan) => scan.at >= weekStart && scan.at < weekEnd).length;
  const prevScans = scans.filter((scan) => scan.at >= prevWeekStart && scan.at < weekStart).length;

  const ordersWeek: OwnerPoint[] = [];
  for (let start = weekStart; start < weekEnd; start += 24 * 60 * 60 * 1000) {
    const end = Math.min(weekEnd, start + 24 * 60 * 60 * 1000);
    ordersWeek.push({
      label: dayLabel(start),
      value: tickets.filter((ticket) => ticket.placedAt >= start && ticket.placedAt < end).length,
    });
  }

  const peakHours: OwnerPoint[] = [];
  for (let hour = 0; hour < 24; hour += 1) {
    peakHours.push({
      label: hour % 4 === 0 ? hourLabel(hour) : "",
      value: week.filter((ticket) => new Date(ticket.placedAt).getHours() === hour).length,
    });
  }

  const buckets = [
    { key: "low", label: "Under ₹300", color: "#7c5cfc", test: (total: number) => total < 300 },
    { key: "mid", label: "₹300 - ₹600", color: "#60a5fa", test: (total: number) => total >= 300 && total < 600 },
    { key: "high", label: "₹600 - ₹1000", color: "#3ecf8e", test: (total: number) => total >= 600 && total < 1000 },
    { key: "top", label: "Above ₹1000", color: "#f5b942", test: (total: number) => total >= 1000 },
  ];
  const valueBuckets = buckets.map((bucket) => {
    const count = week.filter((ticket) => bucket.test(ticket.total)).length;
    return { key: bucket.key, label: bucket.label, count, pct: pct(count, week.length), color: bucket.color };
  });

  const weekQr = week.filter((ticket) => !isTakeawayTicket(ticket) && !isDeliveryTicket(ticket));
  const weekTakeaway = week.filter((ticket) => isTakeawayTicket(ticket));
  const weekDelivery = week.filter((ticket) => isDeliveryTicket(ticket));
  const sources: OwnerSourceSlice[] = [
    { key: "qr", label: "QR Code", count: weekQr.length, pct: pct(weekQr.length, week.length), color: "#7c5cfc" },
    { key: "takeaway", label: "Takeaway", count: weekTakeaway.length, pct: pct(weekTakeaway.length, week.length), color: "#f97316" },
    { key: "delivery", label: "Delivery", count: weekDelivery.length, pct: pct(weekDelivery.length, week.length), color: "#0ea5e9" },
    { key: "web", label: "Direct Website", count: 0, pct: 0, color: "#60a5fa" },
    { key: "walkin", label: "Walk-in", count: 0, pct: 0, color: "#3ecf8e" },
    { key: "social", label: "Social Media", count: 0, pct: 0, color: "#f5b942" },
  ];

  let peakHour = 0;
  let peakOrders = 0;
  peakHours.forEach((point, hour) => {
    if (point.value > peakOrders) {
      peakOrders = point.value;
      peakHour = hour;
    }
  });
  const peakLabel = peakOrders > 0 ? hourLabel(peakHour) : "";

  const sparkScans: number[] = [];
  const sparkAov: number[] = [];
  const sparkReturning: number[] = [];
  const sparkRepeat: number[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const start = daysAgo(i);
    const end = start + 24 * 60 * 60 * 1000;
    const dayOrders = tickets.filter((ticket) => ticket.placedAt >= start && ticket.placedAt < end);
    const dayScans = scans.filter((scan) => scan.at >= start && scan.at < end).length;
    sparkScans.push(dayScans);
    sparkAov.push(averageValue(dayOrders));
    sparkReturning.push(returningCount(dayOrders, tickets, start));
    sparkRepeat.push(repeatRate(dayOrders));
  }

  const insights: string[] = [];
  if (weekScans === 0) {
    insights.push(`No QR scans logged ${periodName} yet. Open a table QR menu to start the scan count.`);
  } else {
    const rate = scanRate(weekQr.length, weekScans);
    insights.push(
      `Scan rate ${periodName} is ${rate}% from ${weekScans} QR ${weekScans === 1 ? "scan" : "scans"} and ${weekQr.length} table ${weekQr.length === 1 ? "order" : "orders"}.`,
    );
  }
  if (week.length === 0) {
    insights.push(`No table orders yet ${periodName}.`);
  } else {
    const delta = prevWeek.length === 0 ? null : Math.round(((week.length - prevWeek.length) / prevWeek.length) * 100);
    insights.push(
      delta == null
        ? `${weekQr.length} table QR ${weekQr.length === 1 ? "order" : "orders"}, ${weekTakeaway.length} takeaway ${weekTakeaway.length === 1 ? "order" : "orders"}, and ${weekDelivery.length} delivery ${weekDelivery.length === 1 ? "order" : "orders"} came in ${periodName}.`
        : `Orders are ${delta >= 0 ? "up" : "down"} ${Math.abs(delta)}% from ${previousName}.`,
    );
    if (peakOrders > 0) {
      insights.push(
        `Peak hour ${periodName} is around ${peakLabel}, with ${peakOrders} ${peakOrders === 1 ? "order" : "orders"}.`,
      );
    }
    insights.push(`Repeat order rate is ${repeatRate(week)}%.`);
    insights.push("Website, walk-in, and social stay at 0 until those channels exist. Takeaway and delivery orders are counted separately from table QR.");
  }

  return {
    scanRate: scanRate(weekQr.length, weekScans),
    previousScanRate: scanRate(prevWeek.filter((ticket) => !isTakeawayTicket(ticket) && !isDeliveryTicket(ticket)).length, prevScans),
    scans: weekScans,
    previousScans: prevScans,
    averageOrderValue: averageValue(week),
    previousAverageOrderValue: averageValue(prevWeek),
    returningCustomers: returningCount(week, tickets, weekStart),
    previousReturningCustomers: returningCount(prevWeek, tickets, prevWeekStart),
    repeatOrderRate: repeatRate(week),
    previousRepeatOrderRate: repeatRate(prevWeek),
    peakLabel,
    peakOrders,
    sparkScans,
    sparkAov,
    sparkReturning,
    sparkRepeat,
    ordersWeek,
    peakHours,
    sources,
    valueBuckets,
    insights,
    exportRows: tickets.map((ticket) => {
      const collected = ticket.paid || ticket.refunded || ticket.cancelled ? 0 : collectedOpenSplitAmount(slug, [ticket.id]);
      return {
        id: ticket.id,
        table: ticket.tableLabel,
        items: ticket.lines.map((line) => `${line.name} x${line.qty}`).join("; "),
        amount: saleAmount(ticket) + collected,
        collected,
        paid: ticket.paid && !ticket.refunded,
        status: ticket.kitchen,
        placedAt: ticket.placedAt,
      };
    }),
  };
}

export type { OwnerStatusSlice };
