import { readStock, writeStock } from "@/lib/feature-store";
import { appendStockMove, menuStockItem } from "@/lib/restaurant-stock";

export function listStock(slug: string) {
  return readStock().filter((row) => row.slug === slug);
}

export function stockFor(slug: string, itemId: string) {
  return listStock(slug).find((row) => row.itemId === itemId) || null;
}

export function isStockSoldOut(slug: string, itemId: string) {
  const row = stockFor(slug, itemId);
  return Boolean(row && row.stock <= 0);
}

export function applyStockSoldOut<T extends { id: string; soldOut?: boolean }>(slug: string, items: T[]): T[] {
  return items.map((item) => (isStockSoldOut(slug, item.id) ? { ...item, soldOut: true } : item));
}

export function lowStockItems(slug: string) {
  return listStock(slug).filter((row) => row.stock <= row.lowAt);
}

export function assertStock(slug: string, need: Map<string, number>) {
  for (const [itemId, qty] of need) {
    const row = stockFor(slug, itemId);
    if (!row) continue;
    if (row.stock < qty) {
      return { ok: false as const, error: "Not enough stock for one of the items." };
    }
  }
  return { ok: true as const };
}

function itemName(slug: string, itemId: string) {
  return menuStockItem(slug, itemId)?.name || itemId;
}

export function takeStock(slug: string, need: Map<string, number>, orderId?: string) {
  const check = assertStock(slug, need);
  if (!check.ok) return check;
  const before = new Map(listStock(slug).map((row) => [row.itemId, row.stock]));
  writeStock(
    readStock().map((row) => {
      if (row.slug !== slug) return row;
      const qty = need.get(row.itemId);
      if (!qty) return row;
      return { ...row, stock: Math.max(0, row.stock - qty) };
    }),
  );
  for (const [itemId, qty] of need) {
    if (!before.has(itemId) || !qty) continue;
    appendStockMove({
      slug,
      itemId,
      itemName: itemName(slug, itemId),
      kind: "sold",
      qty: -qty,
      stockAfter: stockFor(slug, itemId)?.stock ?? 0,
      reason: orderId ? `Order ${orderId}` : "Order placed",
      orderId: orderId || null,
      actor: "guest",
    });
  }
  return { ok: true as const };
}

export function restoreStock(
  slug: string,
  lines: { id: string; qty: number }[],
  meta?: { kind: "cancel" | "refund"; orderId?: string; actor?: string },
) {
  const need = new Map<string, number>();
  for (const line of lines) {
    need.set(line.id, (need.get(line.id) || 0) + line.qty);
  }
  const tracked = new Set(listStock(slug).map((row) => row.itemId));
  writeStock(
    readStock().map((row) => {
      if (row.slug !== slug) return row;
      const qty = need.get(row.itemId);
      if (!qty) return row;
      return { ...row, stock: Math.min(9999, row.stock + qty) };
    }),
  );
  const kind = meta?.kind || "cancel";
  for (const [itemId, qty] of need) {
    if (!tracked.has(itemId) || !qty) continue;
    appendStockMove({
      slug,
      itemId,
      itemName: itemName(slug, itemId),
      kind,
      qty,
      stockAfter: stockFor(slug, itemId)?.stock ?? 0,
      reason: meta?.orderId ? `${kind === "refund" ? "Refund" : "Cancel"} ${meta.orderId}` : kind,
      orderId: meta?.orderId || null,
      actor: meta?.actor || "staff",
    });
  }
}
