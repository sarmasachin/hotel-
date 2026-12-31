"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type StockRow = { id: string; name: string; stock: number | null; lowAt: number };
type StockMove = {
  id: string;
  itemName: string;
  kind: "receive" | "sold" | "cancel" | "refund" | "waste" | "adjust";
  qty: number;
  stockAfter: number | null;
  reason: string;
  orderId: string | null;
  at: number;
};

const KIND_LABEL: Record<StockMove["kind"], string> = {
  receive: "Received",
  sold: "Sold",
  cancel: "Cancelled",
  refund: "Refunded",
  waste: "Waste",
  adjust: "Adjusted",
};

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

export function OwnerStockMoves({ slug }: { slug: string }) {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [moves, setMoves] = useState<StockMove[]>([]);
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch(`/api/owner/features?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await safeReadJson<{ inventory?: StockRow[];
      stockMoves?: StockMove[]; }>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load stock history."));
      return;
    }
    const nextRows = data.inventory || [];
    setRows(nextRows);
    setMoves(data.stockMoves || []);
    setItemId((current) => current || nextRows[0]?.id || "");
  }, [slug]);

  useEffect(() => startClientPoll(load, 4000), [load]);

  async function send(action: "receive_stock" | "waste_stock") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/owner/features", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, action, itemId, qty: Number(qty), reason }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update stock."));
        return;
      }
      setReason("");
      await load();
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Receive, waste, and history</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Receive adds quantity. Waste removes quantity and needs a reason.</p>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-4 grid gap-3 md:grid-cols-4">
        <select
          value={itemId}
          onChange={(event) => setItemId(event.target.value)}
          className="h-10 rounded-full border border-neutral-300 px-3 text-sm"
        >
          {rows.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </select>
        <input
          value={qty}
          onChange={(event) => setQty(event.target.value)}
          type="number"
          min={1}
          className="h-10 rounded-full border border-neutral-300 px-3 text-sm"
          placeholder="Qty"
        />
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="h-10 rounded-full border border-neutral-300 px-3 text-sm"
          placeholder="Reason"
        />
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void send("receive_stock")}
            className="h-10 rounded-full bg-[#7c5cfc] px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            Receive
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void send("waste_stock")}
            className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
          >
            Waste
          </button>
        </div>
      </div>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs text-[#8b93a7]">
            <tr>
              <th className="pb-3 font-medium">When</th>
              <th className="pb-3 font-medium">Item</th>
              <th className="pb-3 font-medium">Move</th>
              <th className="pb-3 font-medium">Qty</th>
              <th className="pb-3 font-medium">After</th>
              <th className="pb-3 font-medium">Reason</th>
            </tr>
          </thead>
          <tbody>
            {moves.length === 0 ? (
              <tr>
                <td className="py-4 text-[#8b93a7]" colSpan={6}>
                  No stock moves yet.
                </td>
              </tr>
            ) : (
              moves.map((move) => (
                <tr key={move.id} className="border-t border-[#f0f2f7]">
                  <td className="py-3 text-[#5d6578]">{new Date(move.at).toLocaleString("en-IN")}</td>
                  <td className="py-3 font-semibold">{move.itemName}</td>
                  <td className="py-3">{KIND_LABEL[move.kind]}</td>
                  <td className="py-3">{move.qty > 0 ? `+${move.qty}` : move.qty}</td>
                  <td className="py-3">{move.stockAfter == null ? "Unlimited" : move.stockAfter}</td>
                  <td className="py-3 text-[#5d6578]">
                    {move.reason}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
