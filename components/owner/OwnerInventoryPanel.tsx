"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, safeReadJson } from "@/lib/app-error";

type StockRow = { id: string; name: string; stock: number | null; lowAt: number };

export function OwnerInventoryPanel({ slug }: { slug: string }) {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [lows, setLows] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const response = await fetch(`/api/owner/features?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await safeReadJson<{ inventory?: StockRow[] }>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load inventory."));
      return;
    }
    setRows(data.inventory || []);
  }, [slug]);

  useEffect(() => startClientPoll(load, 4000), [load]);

  async function save(itemId: string, stock: number | null, lowAt: number, reason: string) {
    setError("");
    const response = await fetch("/api/owner/features", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
      body: JSON.stringify({ slug, action: "set_stock", itemId, stock, lowAt, reason }),
    });
    const data = await safeReadJson<object>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't save stock."));
      return;
    }
    setDrafts((current) => {
      const next = { ...current };
      delete next[itemId];
      return next;
    });
    setError("");
    await load();
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Inventory</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Leave stock blank for unlimited. Zero stock marks the item sold out. A stock change needs a reason.</p>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-xs text-[#8b93a7]">
            <tr>
              <th className="pb-3 font-medium">Item</th>
              <th className="pb-3 font-medium">Stock</th>
              <th className="pb-3 font-medium">Low at</th>
              <th className="pb-3 font-medium">Reason</th>
              <th className="pb-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const low = row.stock != null && row.stock <= row.lowAt;
              return (
                <tr key={row.id} className="border-t border-[#f0f2f7]">
                  <td className="py-3 font-semibold">
                    {row.name}
                    {low ? <span className="ml-2 text-xs font-semibold text-[#d1434b]">Low</span> : null}
                  </td>
                  <td className="py-3">
                    <input
                      value={drafts[row.id] ?? (row.stock == null ? "" : String(row.stock))}
                      onChange={(event) => setDrafts((current) => ({ ...current, [row.id]: event.target.value }))}
                      placeholder="Unlimited"
                      className="h-10 w-28 rounded-full border border-neutral-300 px-3"
                    />
                  </td>
                  <td className="py-3">
                    <input
                      value={lows[row.id] ?? String(row.lowAt)}
                      onChange={(event) => setLows((current) => ({ ...current, [row.id]: event.target.value }))}
                      className="h-10 w-20 rounded-full border border-neutral-300 px-3"
                    />
                  </td>
                  <td className="py-3">
                    <input
                      value={reasons[row.id] ?? ""}
                      onChange={(event) => setReasons((current) => ({ ...current, [row.id]: event.target.value }))}
                      placeholder="Count / correction"
                      className="h-10 w-40 rounded-full border border-neutral-300 px-3"
                    />
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => {
                        const raw = (drafts[row.id] ?? (row.stock == null ? "" : String(row.stock))).trim();
                        void save(row.id, raw === "" ? null : Number(raw), Number(lows[row.id] ?? row.lowAt), reasons[row.id] || "");
                      }}
                      className="rounded-full border border-neutral-300 px-3 py-1 font-semibold"
                    >
                      Save
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
