"use client";

import { useEffect, useState } from "react";

type TableOption = { id: string; label: string };

export function OwnerOrderTransfer({
  slug,
  orderId,
  currentTable,
  onMoved,
}: {
  slug: string;
  orderId: string;
  currentTable: string | null;
  onMoved: () => void;
}) {
  const [tables, setTables] = useState<TableOption[]>([]);
  const [table, setTable] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch(`/api/reception/orders?slug=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" })
      .then((response) => response.json())
      .then((data: { tables?: TableOption[] }) => setTables((data.tables || []).filter((entry) => entry.id !== currentTable)))
      .catch(() => {});
  }, [slug, currentTable]);

  if (!currentTable) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={table} onChange={(event) => setTable(event.target.value)} className="h-11 min-w-0 flex-1 rounded-full border border-[#eceef5] bg-[#f8f9fc] px-3 text-sm text-[#1f2430]">
        <option value="">Move to table</option>
        {tables.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => {
          if (!table) return;
          setError("");
          void fetch("/api/orders/transfer", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
            body: JSON.stringify({ slug, id: orderId, table }),
          })
            .then(async (response) => {
              const data = (await response.json()) as { ok?: boolean; error?: string };
              if (!response.ok || !data.ok) setError(data.error || "Could not move the order.");
              else onMoved();
            })
            .catch(() => setError("No internet connection. Please check your connection and try again."));
        }}
        className="h-11 rounded-full border border-[#eceef5] px-4 text-sm font-semibold text-[#1f2430]"
      >
        Transfer
      </button>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </div>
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
