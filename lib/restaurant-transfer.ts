import { getKitchenTicket, listKitchenTickets, replaceKitchenTicket, type KitchenTicket } from "@/lib/kitchen-orders";
import { findOwnerTable } from "@/lib/owner-tables";
import { createBillId } from "@/lib/restaurant-bill";
import { openBillIdForTable } from "@/lib/restaurant-bill-ops";
import { openSplitForOrder } from "@/lib/restaurant-split";
import { releaseTableFromMerge } from "@/lib/restaurant-merge";
import { listServiceRequests, closeServiceRequest, addServiceRequest } from "@/lib/restaurant-ops";

export function transferKitchenTicket(slug: string, id: string, tableId: string) {
  const ticket = getKitchenTicket(slug, id);
  if (!ticket || ticket.stayId || ticket.roomToken) return { ok: false as const, error: "Order not found." };
  if (ticket.cancelled) return { ok: false as const, error: "Cancelled orders cannot be moved." };
  if (ticket.refunded) return { ok: false as const, error: "Refunded orders cannot be moved." };
  if (ticket.channel === "takeaway" || !ticket.table) {
    return { ok: false as const, error: ticket.channel === "delivery" || ticket.tableLabel === "Delivery" ? "Delivery orders cannot be moved to a table." : "Takeaway orders cannot be moved to a table." };
  }
  if (openSplitForOrder(slug, ticket.id)) {
    return { ok: false as const, error: "This bill is split. Pay or cancel the split shares." };
  }
  const table = findOwnerTable(slug, tableId.trim());
  if (!table) return { ok: false as const, error: "That table QR is not active." };
  if (ticket.table === table.id) return { ok: true as const, order: ticket };

  const fromTable = ticket.table;
  const next: KitchenTicket = {
    ...ticket,
    table: table.id,
    tableLabel: table.label,
    billId: ticket.paid ? ticket.billId : openBillIdForTable(slug, table.id) || createBillId(),
    updatedAt: Date.now(),
  };
  replaceKitchenTicket(next);
  moveOpenRequests(slug, fromTable, table.id, table.label);
  releaseTableFromMerge(slug, fromTable);
  return { ok: true as const, order: next };
}

function moveOpenRequests(slug: string, fromTable: string, toTable: string, toLabel: string) {
  const stillOpen = listKitchenTickets(slug).some(
    (ticket) => ticket.table === fromTable && !ticket.cancelled && !ticket.refunded && (!ticket.paid || ticket.kitchen !== "served"),
  );
  if (stillOpen) return;
  for (const request of listServiceRequests(slug)) {
    if (request.table !== fromTable || request.status !== "open") continue;
    closeServiceRequest(slug, request.id, "table-transfer");
    addServiceRequest({ slug, table: toTable, tableLabel: toLabel, kind: request.kind });
  }
}

export function guestCanMoveOrder(ticket: KitchenTicket, phone: string) {
  return ticket.phone === phone.replace(/\s/g, "") && !ticket.cancelled && !ticket.refunded;
}
