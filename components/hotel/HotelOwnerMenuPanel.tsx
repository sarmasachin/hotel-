"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import {
  type RoomServiceCategory,
  type RoomServiceServes,
} from "@/lib/demo-hotel";
import {
  FilterChip,
  MenuCatalog,
  MenuItemForm,
  readBrowserCookie,
  type MenuItem,
} from "@/components/hotel/HotelOwnerMenuPanelParts";
import { HotelOwnerMenuCategory } from "@/components/hotel/HotelOwnerMenuCategory";
import { HoConfirmModal } from "@/components/hotel/HoConfirmModal";
import { HoEmpty, HoNotice, HoPageHead } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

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
  const [pendingDelete, setPendingDelete] = useState<MenuItem | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/hotel-owner/menu?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ menu?: { categories: RoomServiceCategory[]; items: MenuItem[] } }>(res);
      if (!res.ok || !data?.ok || !data.menu) {
        setError(responseError(res, data, "Couldn't load the menu right now. Please refresh."));
        return;
      }
      setCategories(data.menu.categories.length ? data.menu.categories : CATEGORIES);
      setItems(data.menu.items);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load the menu right now. Please check your connection."));
    }
  }, [slug]);

  useEffect(() => startClientPoll(load), [load]);

  const visible = useMemo(() => {
    const list = filter === "all" ? items : items.filter((item) => item.category === filter);
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [items, filter]);

  const pager = usePagination(visible, 12, `${slug}:${filter}`);

  const groups = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of pager.paged) {
      const rows = map.get(item.category) || [];
      rows.push(item);
      map.set(item.category, rows);
    }
    const ordered = categories
      .filter((category) => map.has(category))
      .map((category) => [category, map.get(category) || []] as [string, MenuItem[]]);
    for (const [category, rows] of map) {
      if (!categories.includes(category as RoomServiceCategory)) ordered.push([category, rows]);
    }
    return ordered;
  }, [categories, pager.paged]);

  const editingItem = items.find((item) => item.id === editingId) || null;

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
      const data = await safeReadJson<{ item?: MenuItem }>(response);
      if (!response.ok || !data?.ok || !data.item) {
        setError(responseError(response, data, "Couldn't add this menu item. Please check the details and try again."));
      } else {
        setItems((current) => [...current, data.item!]);
        setShowAdd(false);
        setNotice(`Added ${data.item.name}.`);
      }
    } catch (err) {
      setError(friendlyFetchError(err));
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
      const data = await safeReadJson<{ item?: MenuItem }>(response);
      if (!response.ok || !data?.ok || !data.item) {
        setError(responseError(response, data, "Couldn't update this menu item. Please check the details and try again."));
      } else {
        setItems((current) => current.map((entry) => (entry.id === data.item!.id ? data.item! : entry)));
        setEditingId(null);
        setNotice(`Updated ${data.item.name}.`);
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  async function savePhoto(item: MenuItem, file: File) {
    if (busyId) return;
    setBusyId(item.id);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.set("slug", slug);
      form.set("itemId", item.id);
      form.set("photo", file);
      const response = await fetch("/api/hotel-owner/menu-photo", {
        method: "POST",
        credentials: "same-origin",
        headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: form,
      });
      const data = await safeReadJson<{ item?: MenuItem }>(response);
      if (!response.ok || !data?.ok || !data.item) {
        setError(responseError(response, data, "Couldn't upload this photo. Please use a clear JPG, PNG, or WebP image."));
      } else {
        setItems((current) => current.map((entry) => (entry.id === data.item!.id ? data.item! : entry)));
        setNotice(`Photo saved for ${data.item.name}.`);
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  async function clearPhoto(item: MenuItem) {
    if (busyId) return;
    setBusyId(item.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/menu-photo", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, itemId: item.id }),
      });
      const data = await safeReadJson<{ item?: MenuItem }>(response);
      if (!response.ok || !data?.ok || !data.item) {
        setError(responseError(response, data, "Couldn't remove this photo right now. Please try again."));
      } else {
        setItems((current) => current.map((entry) => (entry.id === data.item!.id ? data.item! : entry)));
        setNotice(`Default photo restored for ${data.item.name}.`);
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  async function removeItem(item: MenuItem) {
    if (busyId) return;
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
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) {
        setPendingDelete(null);
        setError(responseError(response, data, "Couldn't delete this menu item. Please try again."));
      } else {
        setItems((current) => current.filter((entry) => entry.id !== item.id));
        setEditingId(null);
        setPendingDelete(null);
        setNotice(`Deleted ${item.name}.`);
      }
    } catch (err) {
      setPendingDelete(null);
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Guest menu"
        title="Room service menu"
        detail="Guests see this on the room QR. Set a photo, persons, price, sold out, or delete an item."
        actions={
          <button
            type="button"
            onClick={() => {
              setShowAdd((v) => !v);
              setEditingId(null);
            }}
            className="ho-btn"
          >
            {showAdd ? "Close form" : "Add item"}
          </button>
        }
      >
        <div className="ho-toolbar">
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
      </HoPageHead>

      {showAdd ? (
        <MenuItemForm
          categories={categories}
          busy={busyId === "new"}
          submitLabel="Add to menu"
          onCancel={() => setShowAdd(false)}
          onSubmit={(payload) => void createItem(payload)}
        />
      ) : null}

      <HotelOwnerMenuCategory
        slug={slug}
        categories={categories}
        itemCounts={Object.fromEntries(categories.map((category) => [category, items.filter((item) => item.category === category).length]))}
        onCategories={setCategories}
        onNotice={setNotice}
        onError={setError}
      />

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}

      {editingItem ? (
        <MenuItemForm
          categories={categories}
          busy={busyId === editingItem.id}
          initial={editingItem}
          submitLabel="Save changes"
          onCancel={() => setEditingId(null)}
          onSubmit={(payload) =>
            void patchItem(editingItem.id, {
              name: payload.name,
              category: payload.category,
              price: payload.price,
              detail: payload.detail || null,
              serves: payload.serves,
            })
          }
        />
      ) : null}

      {visible.length === 0 ? (
        <HoEmpty title="No items in this category" detail="Add an item or choose another category." />
      ) : (
        <MenuCatalog
          groups={groups}
          busyId={busyId}
          onSoldOut={(item) => void patchItem(item.id, { soldOut: !item.soldOut })}
          onEdit={(item) => {
            setShowAdd(false);
            setEditingId(item.id);
          }}
          onDelete={(item) => setPendingDelete(item)}
          onPhoto={(item, file) => void savePhoto(item, file)}
          onClearPhoto={(item) => void clearPhoto(item)}
        />
      )}
      {visible.length > 0 ? (
        <HoPagination
          page={pager.page}
          pageSize={pager.pageSize}
          total={pager.total}
          totalPages={pager.totalPages}
          pageSizeOptions={[12, 24, 48, 96]}
          onPage={pager.setPage}
          onPageSize={pager.setPageSize}
          itemLabel="menu items"
        />
      ) : null}
      <HoConfirmModal
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete ${pendingDelete.name}?` : "Delete menu item?"}
        detail="This removes the item from the room service and restaurant QR menu immediately."
        confirmLabel="Delete item"
        tone="danger"
        busy={Boolean(pendingDelete && busyId === pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { if (pendingDelete) void removeItem(pendingDelete); }}
      />
    </div>
  );
}
