import { readReservations, writeReservations, type ReservationRecord } from "@/lib/feature-store";
import { findOwnerTable } from "@/lib/owner-tables";

function nid() {
  return `V${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`;
}

export function listReservations(slug: string) {
  return readReservations()
    .filter((row) => row.slug === slug)
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`) || b.createdAt - a.createdAt);
}

export function addReservation(
  slug: string,
  input: { name?: string; phone?: string; party?: number; date?: string; time?: string; note?: string; table?: string },
) {
  const name = (input.name || "").trim();
  const phone = (input.phone || "").replace(/\s/g, "");
  const party = Math.round(Number(input.party));
  const date = (input.date || "").trim();
  const time = (input.time || "").trim();
  const note = (input.note || "").trim().slice(0, 120);
  const table = (input.table || "").trim() || null;
  if (name.length < 2) return { ok: false as const, error: "Enter the guest name." };
  if (!/^[6-9]\d{9}$/.test(phone)) return { ok: false as const, error: "Enter a 10-digit mobile number." };
  if (!Number.isInteger(party) || party < 1 || party > 20) return { ok: false as const, error: "Party size must be 1 to 20." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false as const, error: "Choose a reservation date." };
  if (!/^\d{2}:\d{2}$/.test(time)) return { ok: false as const, error: "Choose a reservation time." };
  if (table && !findOwnerTable(slug, table)) return { ok: false as const, error: "That table is not available." };

  const next: ReservationRecord = {
    id: nid(),
    slug,
    name,
    phone,
    party,
    date,
    time,
    table,
    note,
    status: "pending",
    createdAt: Date.now(),
  };
  writeReservations([next, ...readReservations()]);
  return { ok: true as const, reservation: next };
}

export function updateReservation(
  slug: string,
  id: string,
  patch: { status?: ReservationRecord["status"]; table?: string | null },
) {
  const all = readReservations();
  const current = all.find((row) => row.slug === slug && row.id === id);
  if (!current) return { ok: false as const, error: "Reservation not found." };
  const status = patch.status || current.status;
  if (!["pending", "confirmed", "seated", "cancelled"].includes(status)) {
    return { ok: false as const, error: "Invalid reservation status." };
  }
  const table = patch.table === undefined ? current.table : patch.table?.trim() || null;
  if (table && !findOwnerTable(slug, table)) return { ok: false as const, error: "That table is not available." };
  const next = { ...current, status, table };
  writeReservations(all.map((row) => (row.id === id && row.slug === slug ? next : row)));
  return { ok: true as const, reservation: next };
}
