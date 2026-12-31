"use client";

import { useState } from "react";
import type { MenuItem } from "@/lib/demo-menu";
import { safeReadJson } from "@/lib/app-error";

export function OwnerMenuTools({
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
  const [category, setCategory] = useState("");
  const [renameFrom, setRenameFrom] = useState(categories[0] || "");
  const [renameTo, setRenameTo] = useState("");
  const [itemId, setItemId] = useState(items[0]?.id || "");
  const [modName, setModName] = useState("");
  const [modPrice, setModPrice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = items.find((item) => item.id === itemId) || items[0];

  async function send(body: Record<string, unknown>) {
    const response = await fetch("/api/owner/menu-extra", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
      body: JSON.stringify({ slug, ...body }),
    });
    const data = await safeReadJson<object>(response);
    if (!response.ok || !data?.ok) throw new Error(data?.error || "Could not update menu.");
  }

  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await task();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update menu.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Categories, photos, add-ons</h2>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <input value={category} onChange={(event) => setCategory(event.target.value)} placeholder="New category" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <button type="button" disabled={busy} onClick={() => void run(() => send({ action: "add_category", name: category }).then(() => setCategory("")))} className="h-10 rounded-full bg-[#7c5cfc] px-4 text-sm font-semibold text-white">
          Add category
        </button>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2 text-sm">
        {categories.map((name) => (
          <li key={name} className="rounded-full border border-[#eceef5] px-3 py-1">
            {name}
            <button type="button" className="ml-2 text-red-600" onClick={() => void run(() => send({ action: "delete_category", name }))}>
              Delete
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <select value={renameFrom} onChange={(event) => setRenameFrom(event.target.value)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm">
          {categories.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        <input value={renameTo} onChange={(event) => setRenameTo(event.target.value)} placeholder="Rename to" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => send({ action: "rename_category", from: renameFrom, to: renameTo }).then(() => setRenameTo("")))}
          className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold"
        >
          Rename
        </button>
      </div>
      <div className="mt-5 grid gap-2 md:grid-cols-2">
        <select value={selected?.id || ""} onChange={(event) => setItemId(event.target.value)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm">
          {items.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
        <label className="flex h-10 items-center rounded-full border border-neutral-300 px-3 text-sm">
          Photo
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="ml-2 text-xs"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file || !selected) return;
              const form = new FormData();
              form.set("slug", slug);
              form.set("itemId", selected.id);
              form.set("photo", file);
              void run(async () => {
                const response = await fetch("/api/owner/menu-extra", {
                  method: "POST",
                  credentials: "same-origin",
                  headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
                  body: form,
                });
                const data = await safeReadJson<object>(response);
                if (!response.ok || !data?.ok) throw new Error(data?.error || "Could not save photo.");
              });
            }}
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input value={modName} onChange={(event) => setModName(event.target.value)} placeholder="Add-on name" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <input value={modPrice} onChange={(event) => setModPrice(event.target.value)} placeholder="Price" type="number" min={0} className="h-10 w-24 rounded-full border border-neutral-300 px-3 text-sm" />
        <button
          type="button"
          disabled={busy || !selected}
          onClick={() =>
            void run(() =>
              send({
                action: "modifiers",
                itemId: selected?.id,
                modifiers: [...(selected?.modifiers || []), { name: modName, price: Number(modPrice) }],
              }).then(() => {
                setModName("");
                setModPrice("");
              }),
            )
          }
          className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold"
        >
          Add add-on
        </button>
      </div>
      <ul className="mt-3 space-y-1 text-sm text-[#5d6578]">
        {(selected?.modifiers || []).map((modifier) => (
          <li key={modifier.id} className="flex justify-between gap-3">
            <span>{modifier.name} · ₹{modifier.price}</span>
            <button
              type="button"
              onClick={() =>
                void run(() =>
                  send({
                    action: "modifiers",
                    itemId: selected?.id,
                    modifiers: (selected?.modifiers || []).filter((entry) => entry.id !== modifier.id),
                  }),
                )
              }
            >
              Remove
            </button>
          </li>
        ))}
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
