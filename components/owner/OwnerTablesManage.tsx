"use client";

import { useState } from "react";
import type { OwnerReport } from "@/lib/owner-reports";
import { safeReadJson } from "@/lib/app-error";

export function OwnerTablesManage({
  slug,
  report,
  onChanged,
}: {
  slug: string;
  report: OwnerReport;
  onChanged: () => void;
}) {
  const [label, setLabel] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  async function send(method: "POST" | "PATCH" | "DELETE", body: Record<string, string | boolean>) {
    const response = await fetch("/api/owner/tables", {
      method,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
      },
      body: JSON.stringify({ slug, ...body }),
    });
    const data = await safeReadJson<object>(response);
    if (!response.ok || !data?.ok) throw new Error(data?.error || "Could not update tables.");
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Tables</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Add a table or rename it. QR codes use the same table list.</p>
      {error ? <p className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="New table name" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <button
          type="button"
          disabled={busy === "add"}
          onClick={() => {
            setBusy("add");
            setError("");
            void send("POST", { label })
              .then(() => {
                setLabel("");
                onChanged();
              })
              .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not add table."))
              .finally(() => setBusy(""));
          }}
          className="h-10 rounded-full bg-[#7c5cfc] px-4 text-sm font-semibold text-white"
        >
          Add table
        </button>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {report.tables.map((table) => (
          <article key={table.table} className="rounded-2xl border border-[#eceef5] px-4 py-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{table.label}</p>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${table.active === false ? "bg-[#fdecee] text-[#d1434b]" : table.busy ? "bg-[#fff6e5] text-[#d09212]" : "bg-[#e9fbf3] text-[#1f9d63]"}`}>
                {table.active === false ? "QR closed" : table.busy ? "Occupied" : "Free"}
              </span>
            </div>
            <p className="mt-2 text-sm text-[#8b93a7]">{table.openOrders} open orders</p>
            <div className="mt-3 flex gap-2">
              <input
                value={drafts[table.table] ?? table.label}
                onChange={(event) => setDrafts((current) => ({ ...current, [table.table]: event.target.value }))}
                className="h-10 min-w-0 flex-1 rounded-full border border-neutral-300 px-3 text-sm"
              />
              <button
                type="button"
                disabled={busy === table.table}
                onClick={() => {
                  setBusy(table.table);
                  setError("");
                  void send("PATCH", { tableId: table.table, label: drafts[table.table] ?? table.label })
                    .then(() => onChanged())
                    .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not rename table."))
                    .finally(() => setBusy(""));
                }}
                className="h-10 rounded-full border border-neutral-300 px-3 text-sm font-semibold"
              >
                Rename
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                disabled={busy === table.table}
                onClick={() => {
                  setBusy(table.table);
                  setError("");
                  void send("PATCH", { tableId: table.table, active: table.active === false })
                    .then(() => onChanged())
                    .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not update table QR."))
                    .finally(() => setBusy(""));
                }}
                className="h-10 rounded-full border border-neutral-300 px-3 text-sm font-semibold"
              >
                {table.active === false ? "Open QR" : "Close QR"}
              </button>
              <button
                type="button"
                disabled={busy === table.table}
                onClick={() => {
                  setBusy(table.table);
                  setError("");
                  void send("DELETE", { tableId: table.table })
                    .then(() => onChanged())
                    .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not delete table."))
                    .finally(() => setBusy(""));
                }}
                className="h-10 rounded-full border border-red-200 px-3 text-sm font-semibold text-red-600"
              >
                Delete
              </button>
            </div>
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
