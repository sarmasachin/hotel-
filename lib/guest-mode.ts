export type GuestMode = {
  delivery: boolean;
  takeaway: boolean;
  table: string | undefined;
};

export function guestModeCookie(slug: string) {
  return `rqm_guest_${slug}`;
}

export function encodeGuestMode(mode: { table?: string | null; takeaway?: boolean; delivery?: boolean }) {
  if (mode.delivery) return "delivery";
  if (mode.takeaway) return "takeaway";
  if (mode.table) return `table:${mode.table}`;
  return "";
}

export function decodeGuestMode(raw: string | undefined): GuestMode | null {
  if (!raw) return null;
  if (raw === "delivery") return { delivery: true, takeaway: false, table: undefined };
  if (raw === "takeaway") return { delivery: false, takeaway: true, table: undefined };
  if (!raw.startsWith("table:")) return null;
  const table = raw.slice(6).trim();
  if (!table || table.length > 40) return null;
  return { delivery: false, takeaway: false, table };
}

export function hasGuestMode(mode: { table?: string | null; takeaway?: boolean; delivery?: boolean }) {
  return mode.delivery === true || mode.takeaway === true || Boolean(mode.table);
}
