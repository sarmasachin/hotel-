import { getDemoRestaurant } from "@/lib/demo-menu";
import {
  readStock,
  readStockMoves,
  writeStock,
  writeStockMoves,
  type StockMoveKind,
  type StockMoveRecord,
  type StockRecord,
} from "@/lib/feature-store";

const MOVE_CAP = 250;

function nid() {
  return `S${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`;
}

export function menuStockItem(slug: string, itemId: string) {
  return getDemoRestaurant(slug)?.items.find((item) => item.id === itemId) || null;
}

export function listStockMoves(slug: string) {
  return readStockMoves()
    .filter((row) => row.slug === slug)
    .sort((a, b) => b.at - a.at)
    .slice(0, 80);
}

export function appendStockMove(input: {
  slug: string;
  itemId: string;
  itemName: string;
  kind: StockMoveKind;
  qty: number;
  stockAfter: number | null;
  reason: string;
  orderId?: string | null;
  actor?: string;
}) {
  const next: StockMoveRecord = {
    id: nid(),
    slug: input.slug,
    itemId: input.itemId,
    itemName: input.itemName,
    kind: input.kind,
    qty: input.qty,
    stockAfter: input.stockAfter,
    reason: input.reason.slice(0, 120),
    orderId: input.orderId || null,
    actor: (input.actor || "system").slice(0, 80),
    at: Date.now(),
  };
  const kept = [next, ...readStockMoves()];
  const mine = kept.filter((row) => row.slug === input.slug).slice(0, MOVE_CAP);
  const others = kept.filter((row) => row.slug !== input.slug);
  writeStockMoves([...mine, ...others]);
  return next;
}

function trackedRow(slug: string, itemId: string) {
  return readStock().find((row) => row.slug === slug && row.itemId === itemId) || null;
}

function writeTracked(slug: string, itemId: string, stock: number, lowAt: number) {
  const all = readStock().filter((row) => !(row.slug === slug && row.itemId === itemId));
  const row: StockRecord = { slug, itemId, stock, lowAt };
  writeStock([row, ...all]);
  return row;
}

function positiveQty(value: unknown) {
  const qty = Math.round(Number(value));
  if (!Number.isInteger(qty) || qty < 1 || qty > 9999) return null;
  return qty;
}

function cleanReason(value: unknown, fallback: string) {
  const reason = String(value || "")
    .trim()
    .replace(/\s+/g, " ");
  if (reason.length >= 2) return reason.slice(0, 120);
  return fallback;
}

export function receiveStock(
  slug: string,
  itemId: string,
  qtyRaw: unknown,
  reasonRaw: unknown,
  actor: string,
) {
  const item = menuStockItem(slug, itemId.trim());
  if (!item) return { ok: false as const, error: "Menu item not found." };
  const qty = positiveQty(qtyRaw);
  if (!qty) return { ok: false as const, error: "Enter a receive quantity from 1 to 9999." };
  const current = trackedRow(slug, item.id);
  const nextStock = (current?.stock || 0) + qty;
  if (nextStock > 9999) return { ok: false as const, error: "Stock cannot go above 9999." };
  const row = writeTracked(slug, item.id, nextStock, current?.lowAt ?? 3);
  appendStockMove({
    slug,
    itemId: item.id,
    itemName: item.name,
    kind: "receive",
    qty,
    stockAfter: row.stock,
    reason: cleanReason(reasonRaw, "Stock received"),
    actor,
  });
  return { ok: true as const, stock: row };
}

export function wasteStock(
  slug: string,
  itemId: string,
  qtyRaw: unknown,
  reasonRaw: unknown,
  actor: string,
) {
  const item = menuStockItem(slug, itemId.trim());
  if (!item) return { ok: false as const, error: "Menu item not found." };
  const qty = positiveQty(qtyRaw);
  if (!qty) return { ok: false as const, error: "Enter a waste quantity from 1 to 9999." };
  const reason = String(reasonRaw || "")
    .trim()
    .replace(/\s+/g, " ");
  if (reason.length < 2) return { ok: false as const, error: "Enter a reason for this waste." };
  const current = trackedRow(slug, item.id);
  if (!current) return { ok: false as const, error: "Set stock for this item before recording waste." };
  if (current.stock < qty) return { ok: false as const, error: "Waste cannot be more than current stock." };
  const row = writeTracked(slug, item.id, current.stock - qty, current.lowAt);
  appendStockMove({
    slug,
    itemId: item.id,
    itemName: item.name,
    kind: "waste",
    qty: -qty,
    stockAfter: row.stock,
    reason: reason.slice(0, 120),
    actor,
  });
  return { ok: true as const, stock: row };
}

export function adjustStock(
  slug: string,
  itemId: string,
  stockRaw: number | null,
  lowAtRaw: unknown,
  reasonRaw: unknown,
  actor: string,
) {
  const item = menuStockItem(slug, itemId.trim());
  if (!item) return { ok: false as const, error: "Menu item not found." };
  const current = trackedRow(slug, item.id);
  const nextLow = Math.max(0, Math.round(Number(lowAtRaw ?? current?.lowAt ?? 3)));
  if (!Number.isFinite(nextLow)) return { ok: false as const, error: "Enter a valid low-stock number." };

  if (stockRaw == null) {
    if (!current) return { ok: true as const, stock: null };
    const reason = String(reasonRaw || "")
      .trim()
      .replace(/\s+/g, " ");
    if (reason.length < 2) return { ok: false as const, error: "Enter a reason for this stock change." };
    writeStock(readStock().filter((row) => !(row.slug === slug && row.itemId === item.id)));
    appendStockMove({
      slug,
      itemId: item.id,
      itemName: item.name,
      kind: "adjust",
      qty: -current.stock,
      stockAfter: null,
      reason: reason.slice(0, 120),
      actor,
    });
    return { ok: true as const, stock: null };
  }

  const nextStock = Math.round(Number(stockRaw));
  if (!Number.isFinite(nextStock) || nextStock < 0 || nextStock > 9999) {
    return { ok: false as const, error: "Enter stock from 0 to 9999, or leave it blank for unlimited." };
  }
  const prevStock = current?.stock ?? null;
  if (prevStock === nextStock) {
    const row = writeTracked(slug, item.id, nextStock, nextLow);
    return { ok: true as const, stock: row };
  }
  const reason = String(reasonRaw || "")
    .trim()
    .replace(/\s+/g, " ");
  if (reason.length < 2) return { ok: false as const, error: "Enter a reason for this stock change." };
  const row = writeTracked(slug, item.id, nextStock, nextLow);
  appendStockMove({
    slug,
    itemId: item.id,
    itemName: item.name,
    kind: "adjust",
    qty: nextStock - (prevStock ?? 0),
    stockAfter: row.stock,
    reason: reason.slice(0, 120),
    actor,
  });
  return { ok: true as const, stock: row };
}
