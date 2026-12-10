export type OwnerRestaurantSettings = {
  name?: string;
  upiId?: string;
  open?: boolean;
};

type SettingsMap = Record<string, OwnerRestaurantSettings>;

const globalStore = globalThis as typeof globalThis & {
  __rqmOwnerSettings?: SettingsMap;
};

function store() {
  if (!globalStore.__rqmOwnerSettings) globalStore.__rqmOwnerSettings = {};
  return globalStore.__rqmOwnerSettings;
}

export function getOwnerSettings(slug: string): OwnerRestaurantSettings {
  return store()[slug] || {};
}

export function setOwnerSettings(slug: string, patch: OwnerRestaurantSettings) {
  const all = store();
  const prev = all[slug] || {};
  const next: OwnerRestaurantSettings = { ...prev };

  if (typeof patch.name === "string") {
    const name = patch.name.trim().replace(/\s+/g, " ");
    if (name.length >= 2 && name.length <= 60) next.name = name;
  }
  if (typeof patch.upiId === "string") {
    const upiId = patch.upiId.trim().toLowerCase();
    if (isValidUpiId(upiId)) next.upiId = upiId;
  }
  if (typeof patch.open === "boolean") next.open = patch.open;

  all[slug] = next;
  return next;
}

export function resolveRestaurantProfile(
  slug: string,
  base: { name: string; upiId: string },
): { name: string; upiId: string; open: boolean } {
  const patch = getOwnerSettings(slug);
  return {
    name: typeof patch.name === "string" && patch.name.length >= 2 ? patch.name : base.name,
    upiId: typeof patch.upiId === "string" && patch.upiId.length > 0 ? patch.upiId : base.upiId,
    open: patch.open !== false,
  };
}

export function isValidUpiId(value: string) {
  // Demo-safe UPI check: local@handle, no spaces.
  return /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,64}$/i.test(value.trim());
}
