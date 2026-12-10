"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  formatHotelRupee,
  formatRoomServiceServes,
  roomServiceServesOptions,
  type RoomServiceCategory,
  type RoomServiceItem,
  type RoomServiceServes,
} from "@/lib/demo-hotel";

type MenuItem = RoomServiceItem & { soldOut: boolean; serves: RoomServiceServes };

const CATEGORIES: RoomServiceCategory[] = [
  "Beverages",
  "Breakfast",
  "Snacks",
  "Chinese",
  "Salads",
  "Veg",
  "Roti & Rice",
  "Non-veg",
  "Desserts",
];

type Filter = "all" | RoomServiceCategory;

export function HotelOwnerMenuPanel({ slug }: { slug: string }) {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<RoomServiceCategory[]>(CATEGORIES);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/hotel-owner/menu?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      menu?: { categories: RoomServiceCategory[]; items: MenuItem[] };
    };
    if (!res.ok || !data.ok || !data.menu) {
      setError(data.error || "Could not load menu.");
      return;
    }
    setCategories(data.menu.categories.length ? data.menu.categories : CATEGORIES);
    setItems(data.menu.items);
    setError("");
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const list = filter === "all" ? items : items.filter((item) => item.category === filter);
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [items, filter]);

  async function createItem(payload: {
    name: string;
    category: string;
    price: number;
    detail: string;
    serves: RoomServiceServes;
  }) {
    if (busyId) return;
    setBusyId("new");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/menu", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, ...payload }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; item?: MenuItem };
      if (!response.ok || !data.ok || !data.item) {
        setError(data.error || "Could not add item.");
      } else {
        setItems((current) => [...current, data.item!]);
        setShowAdd(false);
        setNotice(`Added ${data.item.name}.`);
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyId("");
    }
  }

  async function patchItem(
    itemId: string,
    body: {
      name?: string;
      category?: string;
      price?: number;
      detail?: string | null;
      serves?: RoomServiceServes;
      soldOut?: boolean;
    },
  ) {
    if (busyId) return;
    setBusyId(itemId);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/menu", {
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
        setError(data.error || "Could not update item.");
      } else {
        setItems((current) => current.map((entry) => (entry.id === data.item!.id ? data.item! : entry)));
        setEditingId(null);
        setNotice(`Updated ${data.item.name}.`);
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyId("");
    }
  }

  async function removeItem(item: MenuItem) {
    if (busyId) return;
    if (!window.confirm(`Delete ${item.name} from room service menu?`)) return;
    setBusyId(item.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/menu", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, itemId: item.id }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error || "Could not delete item.");
      } else {
        setItems((current) => current.filter((entry) => entry.id !== item.id));
        setEditingId(null);
        setNotice(`Deleted ${item.name}.`);
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <section className="ha-surface px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="ha-display text-2xl tracking-tight">Room service menu</h2>
            <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
              Guests see this on the room QR. Set persons (1 / 2 / 3 / group), price, sold out, or delete.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAdd((v) => !v);
              setEditingId(null);
            }}
            className="h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white"
          >
            {showAdd ? "Close form" : "Add item"}
          </button>
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <FilterChip label="All" selected={filter === "all"} onClick={() => setFilter("all")} count={items.length} />
          {categories.map((category) => (
            <FilterChip
              key={category}
              label={category}
              selected={filter === category}
              onClick={() => setFilter(category)}
              count={items.filter((item) => item.category === category).length}
            />
          ))}
        </div>
      </section>

      {showAdd ? (
        <MenuItemForm
          categories={categories}
          busy={busyId === "new"}
          submitLabel="Add to menu"
          onCancel={() => setShowAdd(false)}
          onSubmit={(payload) => void createItem(payload)}
        />
      ) : null}

      {error ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}
      {notice ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice}
        </p>
      ) : null}

      {visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-neutral-300 bg-white px-5 py-12 text-center text-sm text-neutral-600">
          No items in this category.
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((item) => (
            <li key={item.id} className="rounded-3xl border border-neutral-200 bg-white px-5 py-4">
              {editingId === item.id ? (
                <MenuItemForm
                  categories={categories}
                  busy={busyId === item.id}
                  initial={item}
                  submitLabel="Save changes"
                  onCancel={() => setEditingId(null)}
                  onSubmit={(payload) =>
                    void patchItem(item.id, {
                      name: payload.name,
                      category: payload.category,
                      price: payload.price,
                      detail: payload.detail || null,
                      serves: payload.serves,
                    })
                  }
                />
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold tracking-tight">{item.name}</p>
                    <p className="mt-1 text-sm text-neutral-600">
                      {item.category} · {formatHotelRupee(item.price)} ·{" "}
                      {formatRoomServiceServes(item.serves)}
                      {item.soldOut ? " · Sold out" : ""}
                    </p>
                    {item.detail ? <p className="mt-1 text-xs text-neutral-500">{item.detail}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void patchItem(item.id, { soldOut: !item.soldOut })}
                      className={`h-10 rounded-full px-4 text-sm font-semibold disabled:opacity-60 ${
                        item.soldOut
                          ? "bg-neutral-900 text-white"
                          : "border border-neutral-300 bg-white"
                      }`}
                    >
                      {item.soldOut ? "Restock" : "Sold out"}
                    </button>
                    <button
                      type="button"
                      disabled={!!busyId}
                      onClick={() => {
                        setShowAdd(false);
                        setEditingId(item.id);
                      }}
                      className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void removeItem(item)}
                      className="h-10 rounded-full border border-red-200 px-4 text-sm font-semibold text-red-700 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FilterChip({
  label,
  selected,
  onClick,
  count,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 shrink-0 rounded-full px-4 text-xs font-semibold ${
        selected ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white"
      }`}
    >
      {label}
      <span className={`ml-1 ${selected ? "text-neutral-300" : "text-neutral-500"}`}>{count}</span>
    </button>
  );
}

function MenuItemForm({
  categories,
  busy,
  initial,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  categories: RoomServiceCategory[];
  busy: boolean;
  initial?: MenuItem;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (payload: {
    name: string;
    category: string;
    price: number;
    detail: string;
    serves: RoomServiceServes;
  }) => void;
}) {
  return (
    <form
      className="rounded-3xl border border-neutral-200 bg-neutral-50 px-5 py-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        const price = Number(data.get("price"));
        const serves = String(data.get("serves") || "1") as RoomServiceServes;
        if (!Number.isFinite(price) || price < 0) return;
        if (!["1", "2", "3", "group"].includes(serves)) return;
        onSubmit({
          name: String(data.get("name") || ""),
          category: String(data.get("category") || ""),
          price: Math.round(price),
          detail: String(data.get("detail") || ""),
          serves,
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-neutral-700 sm:col-span-2">
          Item name
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={initial?.name || ""}
            placeholder="e.g. Masala Tea"
            className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-neutral-700">
          Category
          <select
            name="category"
            required
            defaultValue={initial?.category || categories[0]}
            className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-neutral-700">
          Persons
          <select
            name="serves"
            required
            defaultValue={initial?.serves || "1"}
            className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          >
            {roomServiceServesOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-neutral-700">
          Price (₹)
          <input
            name="price"
            type="number"
            required
            min={0}
            max={100000}
            step={1}
            defaultValue={initial?.price ?? 99}
            className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-neutral-700">
          Detail (optional)
          <input
            name="detail"
            maxLength={120}
            defaultValue={initial?.detail || ""}
            placeholder="e.g. 2 pcs"
            className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy}
          className="h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : submitLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="h-11 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </form>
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
