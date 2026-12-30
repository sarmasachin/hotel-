import { readTableMerges, writeTableMerges } from "@/lib/local-store";
import { sharedRevision } from "@/lib/shared-store";
import { listKitchenTickets, replaceKitchenTicket } from "@/lib/kitchen-orders";
import { findOwnerTable, listOwnerTables } from "@/lib/owner-tables";
import { createBillId, isOpenBillTicket } from "@/lib/restaurant-bill";
import { openSplitForOrder } from "@/lib/restaurant-split";

export type TableMerge = {
  id: string;
  slug: string;
  tables: string[];
  billId: string;
  createdAt: number;
  closedAt: number | null;
};

const globalStore = globalThis as typeof globalThis & {
  __rqmTableMerges?: TableMerge[];
  __rqmTableMergesRev?: string;
};

function store() {
  const rev = sharedRevision("rqm-state.json");
  if (!globalStore.__rqmTableMerges || globalStore.__rqmTableMergesRev !== rev) {
    globalStore.__rqmTableMerges = readTableMerges().filter(isTableMerge);
    globalStore.__rqmTableMergesRev = rev;
  }
  return globalStore.__rqmTableMerges;
}

function persist() {
  writeTableMerges(store());
  globalStore.__rqmTableMergesRev = sharedRevision("rqm-state.json");
}

function isTableMerge(value: unknown): value is TableMerge {
  if (!value || typeof value !== "object") return false;
  const row = value as TableMerge;
  return Boolean(row.id && row.slug && Array.isArray(row.tables) && row.billId);
}

function tableLabel(slug: string, tableId: string) {
  return listOwnerTables(slug).find((table) => table.id === tableId)?.label || `Table ${tableId}`;
}

function openTicketsOn(slug: string, tables: string[]) {
  return listKitchenTickets(slug).filter(
    (ticket) => ticket.table && tables.includes(ticket.table) && isOpenBillTicket(ticket),
  );
}

export function closeSettledMerges(slug: string) {
  let changed = false;
  for (const merge of store()) {
    if (merge.slug !== slug || merge.closedAt) continue;
    if (openTicketsOn(slug, merge.tables).length > 0) continue;
    merge.closedAt = Date.now();
    changed = true;
  }
  if (changed) persist();
}

export function listOpenTableMerges(slug: string) {
  closeSettledMerges(slug);
  return store()
    .filter((merge) => merge.slug === slug && !merge.closedAt)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function openMergeForTable(slug: string, table: string) {
  return listOpenTableMerges(slug).find((merge) => merge.tables.includes(table)) || null;
}

export function mergedTableIds(slug: string, table: string) {
  return openMergeForTable(slug, table)?.tables || [table];
}

export function mergedTableLabel(slug: string, table: string) {
  const ids = mergedTableIds(slug, table);
  return ids.map((id) => tableLabel(slug, id)).join(" + ");
}

export function publicTableMerge(slug: string, merge: TableMerge) {
  return {
    id: merge.id,
    tables: merge.tables,
    label: merge.tables.map((id) => tableLabel(slug, id)).join(" + "),
    billId: merge.billId,
  };
}

export function mergeTables(slug: string, tableIds: string[]) {
  const tables = [...new Set(tableIds.map((id) => id.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );
  if (tables.length < 2) return { ok: false as const, error: "Choose at least two tables to merge." };
  if (tables.length > 6) return { ok: false as const, error: "Merge up to 6 tables." };
  for (const tableId of tables) {
    if (!findOwnerTable(slug, tableId)) return { ok: false as const, error: "That table QR is not active." };
    if (openMergeForTable(slug, tableId)) return { ok: false as const, error: "One of these tables is already merged." };
  }
  const open = openTicketsOn(slug, tables);
  if (open.length === 0) return { ok: false as const, error: "Merge tables that have an unpaid bill." };
  if (open.some((ticket) => openSplitForOrder(slug, ticket.id))) {
    return { ok: false as const, error: "A selected table has a split bill. Pay or cancel the split first." };
  }
  const billId = open.find((ticket) => ticket.billId)?.billId || createBillId();
  for (const ticket of open) {
    if (ticket.billId === billId) continue;
    replaceKitchenTicket({ ...ticket, billId, updatedAt: Date.now() });
  }
  const merge: TableMerge = {
    id: `M${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`,
    slug,
    tables,
    billId,
    createdAt: Date.now(),
    closedAt: null,
  };
  store().unshift(merge);
  persist();
  return { ok: true as const, merge };
}

export function unmergeTables(slug: string, mergeId: string) {
  const merge = store().find((row) => row.slug === slug && row.id === mergeId && !row.closedAt);
  if (!merge) return { ok: false as const, error: "Merged tables not found." };
  const open = openTicketsOn(slug, merge.tables);
  if (open.some((ticket) => openSplitForOrder(slug, ticket.id))) {
    return { ok: false as const, error: "This bill is split. Pay or cancel the split shares." };
  }
  const billByTable = new Map<string, string>();
  for (const ticket of open) {
    if (!ticket.table) continue;
    const billId = billByTable.get(ticket.table) || createBillId();
    billByTable.set(ticket.table, billId);
    replaceKitchenTicket({ ...ticket, billId, updatedAt: Date.now() });
  }
  merge.closedAt = Date.now();
  persist();
  return { ok: true as const, merge };
}

export function releaseTableFromMerge(slug: string, table: string) {
  const merge = openMergeForTable(slug, table);
  if (!merge) return;
  if (openTicketsOn(slug, [table]).length > 0) return;
  merge.tables = merge.tables.filter((id) => id !== table);
  if (merge.tables.length < 2) merge.closedAt = Date.now();
  persist();
}
