"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import {
  formatRoomServiceServes,
  type RoomServiceCategory,
  type RoomServiceServes,
} from "@/lib/demo-hotel";
import {
  MenuItemForm,
  readBrowserCookie,
  type MenuItem,
} from "@/components/hotel/HotelOwnerMenuPanelParts";
import { HotelOwnerMenuCategory } from "@/components/hotel/HotelOwnerMenuCategory";
import { HotelOwnerMenuHero, type MenuKpis } from "@/components/hotel/HotelOwnerMenuHero";
import {
  HotelOwnerMenuToolbar,
  type MenuServesFilter,
  type MenuSort,
  type MenuStockFilter,
  type MenuViewMode,
} from "@/components/hotel/HotelOwnerMenuToolbar";
import { HotelOwnerMenuCatalogLuxury } from "@/components/hotel/HotelOwnerMenuCatalogLuxury";
import { HoConfirmModal } from "@/components/hotel/HoConfirmModal";
import { HoEmpty, HoNotice } from "@/components/hotel/HotelOwnerUi";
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

function csvCell(v: string | number) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadMenuCsv(items: MenuItem[], slug: string) {
  const header = ["Item ID", "Name", "Category", "Price (INR)", "Portion", "Status", "Detail"];
  const rows = items.map((i) => [
    i.id,
    i.name,
    i.category,
    i.price,
    formatRoomServiceServes(i.serves),
    i.soldOut ? "Sold out" : "Available",
    i.detail || "",
  ]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug || "hotel"}-menu.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function HotelOwnerMenuPanel({ slug }: { slug: string }) {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<RoomServiceCategory[]>(CATEGORIES);
  const [categoryFilter, setCategoryFilter] = useState<"all" | RoomServiceCategory>("all");
  const [stockFilter, setStockFilter] = useState<MenuStockFilter>("all");
  const [servesFilter, setServesFilter] = useState<MenuServesFilter>("all");
  const [sort, setSort] = useState<MenuSort>("name");
  const [viewMode, setViewMode] = useState<MenuViewMode>("cards");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [toast, setToast] = useState("");
  const [busyId, setBusyId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MenuItem | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);

  const load = useCallback(async (showSpin = false) => {
    if (showSpin) setLoading(true);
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
    } finally {
      if (showSpin) setLoading(false);
    }
  }, [slug]);

  useEffect(() => startClientPoll(() => load(false)), [load]);

  const kpis = useMemo<MenuKpis>(() => {
    const total = items.length;
    const soldOut = items.filter((i) => i.soldOut).length;
    const available = total - soldOut;
    const avgPrice = total > 0 ? Math.round(items.reduce((s, i) => s + (i.price || 0), 0) / total) : 0;
    return { total, available, soldOut, categoriesCount: categories.length, avgPrice };
  }, [items, categories]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (stockFilter === "available" && item.soldOut) return false;
      if (stockFilter === "sold_out" && !item.soldOut) return false;
      if (servesFilter !== "all" && item.serves !== servesFilter) return false;
      if (!q) return true;
      return [item.name, item.category, item.detail || ""].join(" ").toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => {
      if (sort === "price_asc") return a.price - b.price;
      if (sort === "price_desc") return b.price - a.price;
      return a.name.localeCompare(b.name);
    });
  }, [items, categoryFilter, stockFilter, servesFilter, query, sort]);

  const pager = usePagination(visible, 12, `${slug}:${categoryFilter}:${stockFilter}:${servesFilter}:${sort}:${query}`);

  const groups = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of pager.paged) {
      const rows = map.get(item.category) || [];
      rows.push(item);
      map.set(item.category, rows);
    }
    const ordered = categories
      .filter((c) => map.has(c))
      .map((c) => [c, map.get(c) || []] as [string, MenuItem[]]);
    for (const [c, rows] of map) {
      if (!categories.includes(c as RoomServiceCategory)) ordered.push([c, rows]);
    }
    return ordered;
  }, [categories, pager.paged]);

  const hasFilters = Boolean(query.trim() || categoryFilter !== "all" || stockFilter !== "all" || servesFilter !== "all");
  const editingItem = items.find((item) => item.id === editingId) || null;

  async function createItem(payload: { name: string; category: string; price: number; detail: string; serves: RoomServiceServes }) {
    if (busyId) return;
    setBusyId("new"); setError(""); setNotice("");
    try {
      const res = await fetch("/api/hotel-owner/menu", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, ...payload }),
      });
      const data = await safeReadJson<{ item?: MenuItem }>(res);
      if (!res.ok || !data?.ok || !data.item) setError(responseError(res, data, "Couldn't add this menu item."));
      else { setItems((c) => [...c, data.item!]); setShowAdd(false); showToast(`Added ${data.item.name}`); }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyId(""); }
  }

  async function patchItem(itemId: string, body: { name?: string; category?: string; price?: number; detail?: string | null; serves?: RoomServiceServes; soldOut?: boolean }) {
    if (busyId) return;
    setBusyId(itemId); setError(""); setNotice("");
    try {
      const res = await fetch("/api/hotel-owner/menu", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, itemId, ...body }),
      });
      const data = await safeReadJson<{ item?: MenuItem }>(res);
      if (!res.ok || !data?.ok || !data.item) setError(responseError(res, data, "Couldn't update this menu item."));
      else { setItems((c) => c.map((e) => (e.id === data.item!.id ? data.item! : e))); setEditingId(null); showToast(`Updated ${data.item.name}`); }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyId(""); }
  }

  async function savePhoto(item: MenuItem, file: File) {
    if (busyId) return;
    setBusyId(item.id); setError(""); setNotice("");
    try {
      const form = new FormData();
      form.set("slug", slug); form.set("itemId", item.id); form.set("photo", file);
      const res = await fetch("/api/hotel-owner/menu-photo", {
        method: "POST", credentials: "same-origin",
        headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") }, body: form,
      });
      const data = await safeReadJson<{ item?: MenuItem }>(res);
      if (!res.ok || !data?.ok || !data.item) setError(responseError(res, data, "Couldn't upload this photo."));
      else { setItems((c) => c.map((e) => (e.id === data.item!.id ? data.item! : e))); showToast(`Photo saved for ${data.item.name}`); }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyId(""); }
  }

  async function clearPhoto(item: MenuItem) {
    if (busyId) return;
    setBusyId(item.id); setError(""); setNotice("");
    try {
      const res = await fetch("/api/hotel-owner/menu-photo", {
        method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, itemId: item.id }),
      });
      const data = await safeReadJson<{ item?: MenuItem }>(res);
      if (!res.ok || !data?.ok || !data.item) setError(responseError(res, data, "Couldn't remove this photo."));
      else { setItems((c) => c.map((e) => (e.id === data.item!.id ? data.item! : e))); showToast(`Photo reset for ${data.item.name}`); }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyId(""); }
  }

  async function removeItem(item: MenuItem) {
    if (busyId) return;
    setBusyId(item.id); setError(""); setNotice("");
    try {
      const res = await fetch("/api/hotel-owner/menu", {
        method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, itemId: item.id }),
      });
      const data = await safeReadJson<object>(res);
      setPendingDelete(null);
      if (!res.ok || !data?.ok) setError(responseError(res, data, "Couldn't delete this menu item."));
      else { setItems((c) => c.filter((e) => e.id !== item.id)); setEditingId(null); showToast(`Deleted ${item.name}`); }
    } catch (err) { setPendingDelete(null); setError(friendlyFetchError(err)); }
    finally { setBusyId(""); }
  }

  return (
    <div className="space-y-4">
      <HotelOwnerMenuHero
        kpis={kpis} loading={loading} showAdd={showAdd} showCategories={showCategories}
        canExport={visible.length > 0}
        onToggleAdd={() => { setShowAdd((v) => !v); setEditingId(null); }}
        onToggleCategories={() => setShowCategories((v) => !v)}
        onExport={() => { downloadMenuCsv(visible, slug); showToast(`Exported ${visible.length} menu item(s)`); }}
        onRefresh={() => void load(true)}
        onFilterAvailable={() => setStockFilter("available")}
        onFilterSoldOut={() => setStockFilter("sold_out")}
      />

      {showAdd ? (
        <MenuItemForm categories={categories} busy={busyId === "new"} submitLabel="Add to menu" onCancel={() => setShowAdd(false)} onSubmit={(p) => void createItem(p)} />
      ) : null}

      {showCategories ? (
        <HotelOwnerMenuCategory
          slug={slug} categories={categories}
          itemCounts={Object.fromEntries(categories.map((c) => [c, items.filter((i) => i.category === c).length]))}
          onCategories={setCategories} onNotice={setNotice} onError={setError}
        />
      ) : null}

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}

      {editingItem ? (
        <MenuItemForm
          categories={categories} busy={busyId === editingItem.id} initial={editingItem}
          submitLabel="Save changes" onCancel={() => setEditingId(null)}
          onSubmit={(p) => void patchItem(editingItem.id, { name: p.name, category: p.category, price: p.price, detail: p.detail || null, serves: p.serves })}
        />
      ) : null}

      <HotelOwnerMenuToolbar
        items={items} categories={categories} categoryFilter={categoryFilter} stockFilter={stockFilter}
        servesFilter={servesFilter} sort={sort} viewMode={viewMode} query={query} hasFilters={hasFilters}
        onCategoryFilter={setCategoryFilter} onStockFilter={setStockFilter} onServesFilter={setServesFilter}
        onSort={setSort} onViewMode={setViewMode} onQuery={setQuery}
        onReset={() => { setQuery(""); setCategoryFilter("all"); setStockFilter("all"); setServesFilter("all"); setSort("name"); }}
      />

      {visible.length === 0 ? (
        <HoEmpty title="No menu items match" detail="Try clearing filters, changing category, or adding a new dish." />
      ) : (
        <HotelOwnerMenuCatalogLuxury
          groups={groups} viewMode={viewMode} busyId={busyId}
          onSoldOut={(item) => void patchItem(item.id, { soldOut: !item.soldOut })}
          onEdit={(item) => { setShowAdd(false); setEditingId(item.id); }}
          onDelete={(item) => setPendingDelete(item)}
          onPhoto={(item, file) => void savePhoto(item, file)}
          onClearPhoto={(item) => void clearPhoto(item)}
        />
      )}

      {visible.length > 0 ? (
        <HoPagination
          page={pager.page} pageSize={pager.pageSize} total={pager.total} totalPages={pager.totalPages}
          pageSizeOptions={[12, 24, 48, 96]} onPage={pager.setPage} onPageSize={pager.setPageSize} itemLabel="menu items"
        />
      ) : null}

      <HoConfirmModal
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete ${pendingDelete.name}?` : "Delete menu item?"}
        detail="This removes the item from the room service and restaurant QR menu immediately."
        confirmLabel="Delete item" tone="danger"
        busy={Boolean(pendingDelete && busyId === pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { if (pendingDelete) void removeItem(pendingDelete); }}
      />

      {toast ? (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[60] rounded-full bg-[#13162b] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_14px_32px_rgba(15,23,42,0.3)]">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
