"use client";

import { useState } from "react";
import { formatRupee, type MenuItem } from "@/lib/demo-menu";

export function OwnerMenuEditor({
  slug,
  items,
  onUpdated,
}: {
  slug: string;
  items: MenuItem[];
  onUpdated: (item: MenuItem) => void;
}) {
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});

  async function patchItem(itemId: string, body: { soldOut?: boolean; price?: number }) {
    if (busyId) return;
    setBusyId(itemId);
    setError("");
    try {
      const response = await fetch("/api/owner/menu", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, itemId, ...body }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; item?: MenuItem };
      if (!response.ok || !data.ok || !data.item) {
        setError(data.error || "Could not update menu item.");
      } else {
        onUpdated(data.item);
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
      <h2 className="text-xl font-semibold tracking-tight">Menu control</h2>
      <p className="mt-1 text-sm text-neutral-600">Mark sold out or change price. Guests see this on the live menu.</p>
      {error ? (
        <p className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}
      <ul className="mt-4 divide-y divide-neutral-100">
        {items.map((item) => {
          const draft = draftPrices[item.id] ?? String(item.price);
          const soldOut = item.soldOut === true;
          return (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{item.name}</p>
                <p className="text-sm text-neutral-500">
                  {item.category} · {formatRupee(item.price)}
                  {soldOut ? " · Sold out" : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1 text-sm">
                  <span className="text-neutral-500">₹</span>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={draft}
                    disabled={busyId === item.id}
                    onChange={(event) =>
                      setDraftPrices((current) => ({ ...current, [item.id]: event.target.value }))
                    }
                    className="h-10 w-24 rounded-full border border-neutral-300 px-3 text-sm"
                  />
                </label>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => {
                    const next = Number(draft);
                    if (!Number.isFinite(next) || next < 0) {
                      setError("Enter a valid price.");
                      return;
                    }
                    void patchItem(item.id, { price: Math.round(next) });
                  }}
                  className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
                >
                  Save
                </button>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void patchItem(item.id, { soldOut: !soldOut })}
                  className={`h-10 rounded-full px-4 text-sm font-semibold disabled:opacity-60 ${
                    soldOut
                      ? "bg-neutral-900 text-white"
                      : "border border-neutral-300 bg-white text-neutral-900"
                  }`}
                >
                  {soldOut ? "Restock" : "Sold out"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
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
