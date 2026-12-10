export type OwnerItemOverride = {
  soldOut?: boolean;
  price?: number;
};

type OverrideMap = Record<string, Record<string, OwnerItemOverride>>;

const globalStore = globalThis as typeof globalThis & {
  __rqmOwnerMenu?: OverrideMap;
};

function store() {
  if (!globalStore.__rqmOwnerMenu) globalStore.__rqmOwnerMenu = {};
  return globalStore.__rqmOwnerMenu;
}

export function getOwnerOverrides(slug: string) {
  return store()[slug] || {};
}

export function setOwnerItemOverride(
  slug: string,
  itemId: string,
  patch: OwnerItemOverride,
) {
  const all = store();
  const current = { ...(all[slug] || {}) };
  const prev = current[itemId] || {};
  const next: OwnerItemOverride = { ...prev };

  if (typeof patch.soldOut === "boolean") next.soldOut = patch.soldOut;
  if (typeof patch.price === "number" && Number.isFinite(patch.price) && patch.price >= 0) {
    next.price = Math.round(patch.price);
  }

  current[itemId] = next;
  all[slug] = current;
  return next;
}

export function applyOwnerOverrides<T extends { id: string; price: number }>(
  slug: string,
  items: T[],
): Array<T & { soldOut: boolean }> {
  const overrides = getOwnerOverrides(slug);
  return items.map((item) => {
    const patch = overrides[item.id];
    return {
      ...item,
      price: typeof patch?.price === "number" ? patch.price : item.price,
      soldOut: patch?.soldOut === true,
    };
  });
}
