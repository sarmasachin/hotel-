"use client";

import type { RoomServiceCategory, RoomServiceServes } from "@/lib/demo-hotel";
import type { MenuItem } from "@/components/hotel/HotelOwnerMenuPanelParts";
import { IconGrid, IconList, IconSearch } from "@/components/hotel/HotelOwnerBillsIcons";

export type MenuStockFilter = "all" | "available" | "sold_out";
export type MenuServesFilter = "all" | RoomServiceServes;
export type MenuSort = "name" | "price_asc" | "price_desc";
export type MenuViewMode = "cards" | "table";

export function HotelOwnerMenuToolbar({
  items,
  categories,
  categoryFilter,
  stockFilter,
  servesFilter,
  sort,
  viewMode,
  query,
  hasFilters,
  onCategoryFilter,
  onStockFilter,
  onServesFilter,
  onSort,
  onViewMode,
  onQuery,
  onReset,
}: {
  items: MenuItem[];
  categories: RoomServiceCategory[];
  categoryFilter: "all" | RoomServiceCategory;
  stockFilter: MenuStockFilter;
  servesFilter: MenuServesFilter;
  sort: MenuSort;
  viewMode: MenuViewMode;
  query: string;
  hasFilters: boolean;
  onCategoryFilter: (v: "all" | RoomServiceCategory) => void;
  onStockFilter: (v: MenuStockFilter) => void;
  onServesFilter: (v: MenuServesFilter) => void;
  onSort: (v: MenuSort) => void;
  onViewMode: (v: MenuViewMode) => void;
  onQuery: (v: string) => void;
  onReset: () => void;
}) {
  const selectCls =
    "h-9 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] outline-none hover:border-[#c7d2fe] focus:border-[#6d5efc]";

  return (
    <section className="overflow-hidden rounded-[22px] border border-[#e4e9f5] bg-white shadow-[0_10px_28px_rgba(15,18,36,0.045)]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div
          className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1"
          role="tablist"
          aria-label="Filter menu by category"
        >
          <CatTab
            label="All"
            count={items.length}
            active={categoryFilter === "all"}
            onClick={() => onCategoryFilter("all")}
          />
          {categories.map((cat) => (
            <CatTab
              key={cat}
              label={cat}
              count={items.filter((i) => i.category === cat).length}
              active={categoryFilter === cat}
              onClick={() => onCategoryFilter(cat)}
            />
          ))}
        </div>

        <div className="inline-flex h-9 items-center rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1" role="group" aria-label="Menu view mode">
          <button
            type="button"
            onClick={() => onViewMode("cards")}
            className={`inline-flex h-7 items-center gap-1 rounded-full px-3 text-[11px] font-bold transition ${
              viewMode === "cards" ? "bg-white text-[#13162b] shadow-sm" : "text-[#64748b]"
            }`}
          >
            <IconGrid className="h-3.5 w-3.5" />
            Cards
          </button>
          <button
            type="button"
            onClick={() => onViewMode("table")}
            className={`inline-flex h-7 items-center gap-1 rounded-full px-3 text-[11px] font-bold transition ${
              viewMode === "table" ? "bg-white text-[#13162b] shadow-sm" : "text-[#64748b]"
            }`}
          >
            <IconList className="h-3.5 w-3.5" />
            Table
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[#eef1f8] bg-[#fcfdff] px-4 py-3">
        <label className="relative min-w-[200px] flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]">
            <IconSearch className="h-3.5 w-3.5" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search dish name, description, or category…"
            className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white pl-8 pr-3 text-xs font-medium text-[#13162b] outline-none placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:ring-4 focus:ring-[#6d5efc]/12"
          />
        </label>

        <select value={stockFilter} aria-label="Availability filter" onChange={(e) => onStockFilter(e.target.value as MenuStockFilter)} className={selectCls}>
          <option value="all">All availability</option>
          <option value="available">Available</option>
          <option value="sold_out">Sold out</option>
        </select>

        <select value={servesFilter} aria-label="Portion filter" onChange={(e) => onServesFilter(e.target.value as MenuServesFilter)} className={selectCls}>
          <option value="all">All portions</option>
          <option value="1">1 person</option>
          <option value="2">2 persons</option>
          <option value="3">3 persons</option>
          <option value="group">Group / family</option>
        </select>

        <select value={sort} aria-label="Sort menu" onChange={(e) => onSort(e.target.value as MenuSort)} className={selectCls}>
          <option value="name">Name (A → Z)</option>
          <option value="price_asc">Price: Low → High</option>
          <option value="price_desc">Price: High → Low</option>
        </select>

        {hasFilters ? (
          <button
            type="button"
            onClick={onReset}
            className="h-9 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-bold text-[#64748b] hover:bg-[#f8fafc] hover:text-[#13162b]"
          >
            Reset
          </button>
        ) : null}
      </div>
    </section>
  );
}

function CatTab({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${
        active ? "bg-[#13162b] text-white shadow-sm" : "text-[#525c73] hover:bg-white/70 hover:text-[#13162b]"
      }`}
    >
      <span>{label}</span>
      <span className={`inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none ${active ? "bg-white/20 text-white" : "bg-white text-[#64748b]"}`}>
        {count}
      </span>
    </button>
  );
}
