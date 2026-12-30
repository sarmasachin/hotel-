import { readTables, writeTables, type OwnerTableRecord } from "@/lib/local-store";

const DEFAULT_TABLE_COUNT = 12;
const MAX_TABLES = 40;

function defaults(): OwnerTableRecord[] {
  return Array.from({ length: DEFAULT_TABLE_COUNT }, (_, index) => {
    const id = String(index + 1);
    return { id, label: `Table ${id}` };
  });
}

export function listOwnerTables(slug: string): OwnerTableRecord[] {
  const saved = readTables(slug);
  if (saved && saved.length > 0) return saved.map((table) => ({ ...table, active: table.active !== false }));
  return defaults();
}

export function findOwnerTable(slug: string, tableId: string) {
  return listOwnerTables(slug).find((table) => table.id === tableId && table.active !== false) || null;
}

export function findOwnerTableRecord(slug: string, tableId: string) {
  return listOwnerTables(slug).find((table) => table.id === tableId) || null;
}

export function addOwnerTable(slug: string, label?: string) {
  const tables = listOwnerTables(slug);
  if (tables.length >= MAX_TABLES) return { ok: false as const, error: "Table limit reached." };
  const nextId = String(Math.max(0, ...tables.map((table) => Number(table.id) || 0)) + 1);
  const nextLabel = (label || `Table ${nextId}`).trim().replace(/\s+/g, " ");
  if (nextLabel.length < 2 || nextLabel.length > 40) {
    return { ok: false as const, error: "Enter a table name between 2 and 40 characters." };
  }
  const next = [...tables, { id: nextId, label: nextLabel, active: true }];
  writeTables(slug, next);
  return { ok: true as const, tables: next };
}

export function renameOwnerTable(slug: string, tableId: string, label: string) {
  const tables = listOwnerTables(slug);
  const nextLabel = label.trim().replace(/\s+/g, " ");
  if (nextLabel.length < 2 || nextLabel.length > 40) {
    return { ok: false as const, error: "Enter a table name between 2 and 40 characters." };
  }
  if (!tables.some((table) => table.id === tableId)) {
    return { ok: false as const, error: "Table not found." };
  }
  const next = tables.map((table) => (table.id === tableId ? { ...table, label: nextLabel } : table));
  writeTables(slug, next);
  return { ok: true as const, tables: next };
}

export function setOwnerTableActive(slug: string, tableId: string, active: boolean) {
  const tables = listOwnerTables(slug);
  if (!tables.some((table) => table.id === tableId)) return { ok: false as const, error: "Table not found." };
  const next = tables.map((table) => (table.id === tableId ? { ...table, active } : table));
  writeTables(slug, next);
  return { ok: true as const, tables: next };
}

export function deleteOwnerTable(slug: string, tableId: string) {
  const tables = listOwnerTables(slug);
  if (!tables.some((table) => table.id === tableId)) return { ok: false as const, error: "Table not found." };
  if (tables.length <= 1) return { ok: false as const, error: "Keep at least one table." };
  const next = tables.filter((table) => table.id !== tableId);
  writeTables(slug, next);
  return { ok: true as const, tables: next };
}
