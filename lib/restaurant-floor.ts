import { listKitchenTickets, type KitchenTicket } from "@/lib/kitchen-orders";
import { listOwnerTables } from "@/lib/owner-tables";
import { listServiceRequests } from "@/lib/restaurant-ops";
import { collectedOpenSplitAmount } from "@/lib/restaurant-split";
import { openMergeForTable, mergedTableLabel } from "@/lib/restaurant-merge";
import { lowStockItems } from "@/lib/restaurant-inventory";
import { getDemoRestaurant } from "@/lib/demo-menu";

const LATE_MINUTES: Record<string, number> = {
  received: 10,
  preparing: 20,
  ready: 8,
};

export type LateOrder = {
  id: string;
  tableLabel: string;
  kitchen: KitchenTicket["kitchen"];
  placedAt: number;
  waitingMin: number;
  lateByMin: number;
};

export type FloorTable = {
  table: string;
  label: string;
  busy: boolean;
  unpaid: number;
  waiterPending: boolean;
  billPending: boolean;
  openOrders: number;
  active: boolean;
  mergedLabel: string;
};

function restaurantOpen(ticket: KitchenTicket) {
  return !ticket.stayId && !ticket.roomToken && ticket.cancelled !== true && ticket.refunded !== true;
}

export function listLateOrders(slug: string, now = Date.now()): LateOrder[] {
  return listKitchenTickets(slug)
    .filter((ticket) => restaurantOpen(ticket) && ticket.kitchen !== "served")
    .flatMap((ticket) => {
      const limit = LATE_MINUTES[ticket.kitchen];
      if (!limit) return [];
      const waitingMin = Math.floor((now - ticket.placedAt) / 60000);
      if (waitingMin < limit) return [];
      return [
        {
          id: ticket.id,
          tableLabel: ticket.tableLabel,
          kitchen: ticket.kitchen,
          placedAt: ticket.placedAt,
          waitingMin,
          lateByMin: waitingMin - limit,
        },
      ];
    })
    .sort((a, b) => b.lateByMin - a.lateByMin);
}

export function buildFloorView(slug: string): FloorTable[] {
  const tickets = listKitchenTickets(slug).filter(restaurantOpen);
  const requests = listServiceRequests(slug).filter((row) => row.status === "open");
  return listOwnerTables(slug).map((table) => {
    const onTable = tickets.filter((ticket) => ticket.table === table.id);
    const unpaidTickets = onTable.filter((ticket) => !ticket.paid);
    const unpaid =
      unpaidTickets.reduce((sum, ticket) => sum + ticket.total, 0) -
      collectedOpenSplitAmount(
        slug,
        unpaidTickets.map((ticket) => ticket.id),
      );
    const openOrders = onTable.filter((ticket) => ticket.kitchen !== "served" || !ticket.paid).length;
    return {
      table: table.id,
      label: table.label,
      busy: openOrders > 0,
      unpaid,
      waiterPending: requests.some((row) => row.table === table.id && row.kind === "waiter"),
      billPending: requests.some((row) => row.table === table.id && row.kind === "bill"),
      openOrders,
      active: table.active !== false,
      mergedLabel: openMergeForTable(slug, table.id) ? mergedTableLabel(slug, table.id) : "",
    };
  });
}

export function ownerHomeOps(slug: string) {
  const restaurant = getDemoRestaurant(slug);
  const names = new Map((restaurant?.items || []).map((item) => [item.id, item.name]));
  return {
    lateOrders: listLateOrders(slug),
    floor: buildFloorView(slug),
    lowStock: lowStockItems(slug).map((row) => ({
      itemId: row.itemId,
      name: names.get(row.itemId) || row.itemId,
      stock: row.stock,
      lowAt: row.lowAt,
    })),
  };
}
