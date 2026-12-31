"use client";

import { useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { Diet, MenuItem } from "@/lib/demo-menu";
import { safeReadJson } from "@/lib/app-error";

export function OwnerMenuEditor({
  slug,
  items,
  categories,
  onChanged,
}: {
  slug: string;
  items: MenuItem[];
  categories: string[];
  onChanged: () => void;
}) {
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [category, setCategory] = useState(categories[0] || "Main");
  const [diet, setDiet] = useState<Diet>("veg");
  const [price, setPrice] = useState("");
  const [detail, setDetail] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editDiet, setEditDiet] = useState<Diet>("veg");
  const [editDetail, setEditDetail] = useState("");

  async function send(method: "POST" | "PATCH" | "DELETE", body: Record<string, unknown>) {
    const response = await fetch("/api/owner/menu", {
      method,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
      },
      body: JSON.stringify({ slug, ...body }),
    });
    const data = await safeReadJson<object>(response);
    if (!response.ok || !data?.ok) throw new Error(data?.error || "Could not update menu.");
  }

  async function patchItem(itemId: string, body: Record<string, unknown>) {
    if (busyId) return false;
    setBusyId(itemId);
    setError("");
    try {
      await send("PATCH", { itemId, ...body });
      onChanged();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update menu item.");
      return false;
    } finally {
      setBusyId("");
    }
  }

  async function addItem() {
    if (busyId) return;
    setBusyId("new");
    setError("");
    try {
      await send("POST", { name, category, diet, price: Number(price), detail });
      setName("");
      setPrice("");
      setDetail("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add menu item.");
    } finally {
      setBusyId("");
    }
  }

  async function removeItem(itemId: string) {
    if (busyId) return;
    setBusyId(itemId);
    setError("");
    try {
      await send("DELETE", { itemId });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete menu item.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="rounded-2xl bg-white px-5 py-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-xl font-semibold tracking-tight">Menu control</h2>
      <p className="mt-1 text-sm text-slate-500">Add, edit, delete, change price, or mark sold out. Guests see this on the live menu.</p>
      {error ? <p className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-6">
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Item name" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm">
          {categories.map((entry) => (
            <option key={entry} value={entry}>{entry}</option>
          ))}
        </select>
        <select value={diet} onChange={(event) => setDiet(event.target.value as Diet)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm">
          <option value="veg">Veg</option>
          <option value="nonveg">Non-veg</option>
          <option value="egg">Egg</option>
        </select>
        <input value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Price" type="number" min={0} className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <input value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Detail" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <button type="button" disabled={busyId === "new"} onClick={() => void addItem()} className="h-10 rounded-full bg-[#7c5cfc] px-4 text-sm font-semibold text-white disabled:opacity-60">
          Add item
        </button>
      </div>

      <ul className="mt-4 divide-y divide-neutral-100">
        {items.map((item) => {
          const draft = draftPrices[item.id] ?? String(item.price);
          const soldOut = item.soldOut === true;
          return (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                {editingId === item.id ? (
                  <div className="grid gap-2">
                    <input value={editName} onChange={(event) => setEditName(event.target.value)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
                    <select value={editCategory} onChange={(event) => setEditCategory(event.target.value)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm">
                      {categories.map((entry) => (
                        <option key={entry} value={entry}>{entry}</option>
                      ))}
                    </select>
                    <select value={editDiet} onChange={(event) => setEditDiet(event.target.value as Diet)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm">
                      <option value="veg">Veg</option>
                      <option value="nonveg">Non-veg</option>
                      <option value="egg">Egg</option>
                    </select>
                    <input value={editDetail} onChange={(event) => setEditDetail(event.target.value)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm" placeholder="Detail" />
                  </div>
                ) : (
                  <p className="font-semibold">{item.name}</p>
                )}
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
                    onChange={(event) => setDraftPrices((current) => ({ ...current, [item.id]: event.target.value }))}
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
                {editingId === item.id ? (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => {
                      void patchItem(item.id, { name: editName, category: editCategory, diet: editDiet, detail: editDetail }).then((ok) => {
                        if (ok) setEditingId("");
                      });
                    }}
                    className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold"
                  >
                    Save edit
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setEditName(item.name);
                      setEditCategory(item.category);
                      setEditDiet(item.diet);
                      setEditDetail(item.detail || "");
                    }}
                    className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold"
                  >
                    Edit
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void patchItem(item.id, { soldOut: !soldOut })}
                  className={`h-10 rounded-full px-4 text-sm font-semibold disabled:opacity-60 ${soldOut ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white text-neutral-900"}`}
                >
                  {soldOut ? "Restock" : "Sold out"}
                </button>
                <button type="button" disabled={busyId === item.id} onClick={() => void removeItem(item.id)} className="h-10 rounded-full border border-red-200 px-4 text-sm font-semibold text-red-600">
                  Delete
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
