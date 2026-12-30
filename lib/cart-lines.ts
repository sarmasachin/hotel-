import { emitSession } from "@/lib/session-bus";

export type CartLine = {
  key: string;
  itemId: string;
  qty: number;
  modifiers: string[];
};


function cartKey(slug: string) {
  return `rqm-cart:${slug}`;
}

const cartMemo = new Map<string, { raw: string | null; lines: CartLine[] }>();

export function lineKey(itemId: string, modifiers: string[]) {
  return `${itemId}::${[...modifiers].sort().join(",")}`;
}

export function getCartSnapshot(slug: string): CartLine[] {
  if (typeof window === "undefined") return [];
  const raw = sessionStorage.getItem(cartKey(slug));
  const hit = cartMemo.get(slug);
  if (hit && hit.raw === raw) return hit.lines;
  const lines = readCartLines(slug);
  cartMemo.set(slug, { raw, lines });
  return lines;
}

export function readCartLines(slug: string): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(cartKey(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.flatMap((row) => {
        if (!row || typeof row !== "object") return [];
        const line = row as Partial<CartLine>;
        const itemId = String(line.itemId || "");
        const qty = Number(line.qty);
        const modifiers = Array.isArray(line.modifiers) ? line.modifiers.map(String) : [];
        if (!itemId || !Number.isInteger(qty) || qty < 1 || qty > 20) return [];
        return [{ key: lineKey(itemId, modifiers), itemId, qty, modifiers }];
      });
    }
    if (parsed && typeof parsed === "object") {
      return Object.entries(parsed as Record<string, unknown>).flatMap(([itemId, value]) => {
        const qty = Number(value);
        if (!itemId || !Number.isInteger(qty) || qty < 1 || qty > 20) return [];
        return [{ key: lineKey(itemId, []), itemId, qty, modifiers: [] }];
      });
    }
    return [];
  } catch {
    return [];
  }
}

export function writeCartLines(slug: string, lines: CartLine[]) {
  sessionStorage.setItem(cartKey(slug), JSON.stringify(lines));
  cartMemo.delete(slug);
  emitSession();
}

export function addCartLine(lines: CartLine[], itemId: string, modifiers: string[], qty = 1) {
  const key = lineKey(itemId, modifiers);
  const existing = lines.find((line) => line.key === key);
  if (!existing) return [...lines, { key, itemId, qty: Math.min(qty, 20), modifiers: [...modifiers].sort() }];
  return lines.map((line) => (line.key === key ? { ...line, qty: Math.min(20, line.qty + qty) } : line));
}

export function setCartLineQty(lines: CartLine[], key: string, qty: number) {
  if (qty <= 0) return lines.filter((line) => line.key !== key);
  return lines.map((line) => (line.key === key ? { ...line, qty: Math.min(20, qty) } : line));
}
