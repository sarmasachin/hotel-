"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, safeReadJson } from "@/lib/app-error";

type Reservation = {
  id: string;
  name: string;
  phone: string;
  party: number;
  date: string;
  time: string;
  table: string | null;
  note: string;
  status: "pending" | "confirmed" | "seated" | "cancelled";
};

type TableOption = { id: string; label: string };

export function OwnerReservePanel({ slug }: { slug: string }) {
  const [rows, setRows] = useState<Reservation[]>([]);
  const [tables, setTables] = useState<TableOption[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const response = await fetch(`/api/owner/features?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await safeReadJson<{ reservations?: Reservation[]; tables?: TableOption[] }>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load reservations."));
      return;
    }
    setRows(data.reservations || []);
    setTables(data.tables || []);
    setError("");
  }, [slug]);

  useEffect(() => startClientPoll(load, 8000), [load]);

  async function update(id: string, status: Reservation["status"], table?: string | null) {
    setError("");
    const response = await fetch("/api/owner/features", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
      body: JSON.stringify({ slug, action: "reservation", id, status, table }),
    });
    const data = await safeReadJson<object>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't update reservation."));
      return;
    }
    await load();
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Table reservations</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Guest requests from the reserve page. Confirm, seat, or cancel.</p>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-4 space-y-3">
        {rows.length === 0 ? <p className="text-sm text-[#8b93a7]">No reservations yet.</p> : null}
        {rows.map((row) => (
          <article key={row.id} className="rounded-2xl border border-[#eceef5] px-4 py-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{row.name} · {row.party} guests</p>
                <p className="text-sm text-[#8b93a7]">{row.date} {row.time} · {row.phone}{row.note ? ` · ${row.note}` : ""}</p>
              </div>
              <span className="rounded-full bg-[#f4f6fb] px-2.5 py-1 text-xs font-semibold">{row.status}</span>
            </div>
            {row.status !== "cancelled" && row.status !== "seated" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <select
                  value={row.table || ""}
                  onChange={(event) => void update(row.id, row.status, event.target.value || null)}
                  className="h-10 rounded-full border border-neutral-300 px-3 text-sm"
                >
                  <option value="">Any table</option>
                  {tables.map((table) => (
                    <option key={table.id} value={table.id}>{table.label}</option>
                  ))}
                </select>
                {row.status === "pending" ? (
                  <button type="button" onClick={() => void update(row.id, "confirmed", row.table)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm font-semibold">
                    Confirm
                  </button>
                ) : null}
                <button type="button" onClick={() => void update(row.id, "seated", row.table)} className="h-10 rounded-full bg-[#7c5cfc] px-3 text-sm font-semibold text-white">
                  Seat
                </button>
                <button type="button" onClick={() => void update(row.id, "cancelled", row.table)} className="h-10 rounded-full border border-red-200 px-3 text-sm font-semibold text-red-600">
                  Cancel
                </button>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}

function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
