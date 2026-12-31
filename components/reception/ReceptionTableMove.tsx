"use client";

import { useEffect, useState } from "react";
import { readBrowserCookie } from "@/components/reception/reception-ui";

type TableOption = { id: string; label: string };

export function ReceptionTableMove({
  slug,
  orderId,
  currentTable,
  onMoved,
}: {
  slug: string;
  orderId: string;
  currentTable: string;
  onMoved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [tables, setTables] = useState<TableOption[]>([]);
  const [table, setTable] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    void fetch(`/api/reception/orders?slug=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" })
      .then((response) => response.json())
      .then((data: { tables?: TableOption[] }) => setTables((data.tables || []).filter((entry) => entry.id !== currentTable)))
      .catch(() => setError("Could not load tables. Try again."));
  }, [open, slug, currentTable]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 text-left text-sm font-semibold text-[#7c5cfc]"
      >
        Guest changed table? Move this bill
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-2xl border border-[#eceef5] bg-[#f8f9fc] p-3">
      <p className="text-sm font-semibold text-[#1f2430]">Which table should this bill go to?</p>
      <p className="mt-1 text-xs text-[#8b93a7]">Use this only if the guest sat at another table.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select
          value={table}
          onChange={(event) => {
            setTable(event.target.value);
            setError("");
          }}
          className="h-11 w-full rounded-full border border-[#eceef5] bg-white px-3 text-sm text-[#1f2430] sm:w-auto sm:min-w-0 sm:flex-1"
        >
          <option value="">Choose new table</option>
          {tables.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!table) {
              setError("Choose a new table first.");
              return;
            }
            setBusy(true);
            setError("");
            void fetch("/api/orders/transfer", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
              body: JSON.stringify({ slug, id: orderId, table }),
            })
              .then(async (response) => {
                const data = (await response.json()) as { ok?: boolean; error?: string };
                if (!response.ok || !data.ok) setError(data.error || "Could not move the bill. Try again.");
                else onMoved();
              })
              .catch(() => setError("No internet connection. Please check your connection and try again."))
              .finally(() => setBusy(false));
          }}
          className="h-11 rounded-full bg-[#1f2430] px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Moving…" : "Move bill"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setTable("");
            setError("");
          }}
          className="h-11 rounded-full border border-[#eceef5] bg-white px-4 text-sm font-semibold text-[#1f2430]"
        >
          Cancel
        </button>
      </div>
      {error ? <p className="mt-2 text-sm text-[#d1434b]">{error}</p> : null}
    </div>
  );
}
