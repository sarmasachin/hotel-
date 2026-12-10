import { listKitchenTickets } from "@/lib/kitchen-orders";

function startOfDay(ms: number) {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function daysAgo(days: number) {
  return startOfDay(Date.now()) - days * 24 * 60 * 60 * 1000;
}

export function buildOwnerReport(slug: string) {
  const tickets = listKitchenTickets(slug);
  const todayStart = startOfDay(Date.now());
  const weekStart = daysAgo(6);

  const today = tickets.filter((ticket) => ticket.placedAt >= todayStart);
  const week = tickets.filter((ticket) => ticket.placedAt >= weekStart);

  function summarize(list: typeof tickets) {
    const paid = list.filter((ticket) => ticket.paid);
    const unpaid = list.filter((ticket) => !ticket.paid);
    const sales = paid.reduce((sum, ticket) => sum + ticket.total, 0);
    const open = unpaid.reduce((sum, ticket) => sum + ticket.total, 0);
    const itemCounts: Record<string, { name: string; qty: number }> = {};
    for (const ticket of list) {
      for (const line of ticket.lines) {
        const current = itemCounts[line.id] || { name: line.name, qty: 0 };
        current.qty += line.qty;
        itemCounts[line.id] = current;
      }
    }
    const topItems = Object.values(itemCounts)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);
    return {
      orders: list.length,
      paidOrders: paid.length,
      unpaidOrders: unpaid.length,
      salesTotal: sales,
      unpaidTotal: open,
      topItems,
    };
  }

  return {
    slug,
    generatedAt: Date.now(),
    today: summarize(today),
    week: summarize(week),
    all: summarize(tickets),
    tables: Array.from({ length: 12 }, (_, index) => {
      const table = String(index + 1);
      return {
        table,
        label: `Table ${table}`,
        menuUrl: `/${slug}?table=${encodeURIComponent(table)}`,
      };
    }),
  };
}
