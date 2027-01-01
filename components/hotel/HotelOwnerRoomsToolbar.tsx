"use client";

import { hotelRoomTypeOptions, type HotelRoomType } from "@/lib/demo-hotel";
import type { OwnerRoom } from "@/components/hotel/HotelOwnerRoomsPanelParts";
import { IconGrid, IconList, IconSearch } from "@/components/hotel/HotelOwnerBillsIcons";

export type RoomTypeFilter = "all" | HotelRoomType;
export type RoomStayFilter = "all" | "vacant" | "occupied" | "ooo";
export type RoomHkFilter = "all" | "ready" | "needs_cleaning" | "cleaning" | "dirty";
export type RoomSort = "number" | "rate_desc" | "rate_asc";
export type RoomViewMode = "cards" | "table";

export function HotelOwnerRoomsToolbar({
  rooms,
  typeFilter,
  stayFilter,
  hkFilter,
  query,
  sort,
  viewMode,
  hasFilters,
  onTypeFilter,
  onStayFilter,
  onHkFilter,
  onQuery,
  onSort,
  onViewMode,
  onReset,
}: {
  rooms: OwnerRoom[];
  typeFilter: RoomTypeFilter;
  stayFilter: RoomStayFilter;
  hkFilter: RoomHkFilter;
  query: string;
  sort: RoomSort;
  viewMode: RoomViewMode;
  hasFilters: boolean;
  onTypeFilter: (v: RoomTypeFilter) => void;
  onStayFilter: (v: RoomStayFilter) => void;
  onHkFilter: (v: RoomHkFilter) => void;
  onQuery: (v: string) => void;
  onSort: (v: RoomSort) => void;
  onViewMode: (v: RoomViewMode) => void;
  onReset: () => void;
}) {
  const selectCls =
    "h-9 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 text-xs font-semibold text-[#334155] outline-none transition hover:border-[#c7d2fe] hover:bg-white focus:border-[#6d5efc] focus:bg-white";

  return (
    <section className="overflow-hidden rounded-[22px] border border-[#e4e9f5] bg-white shadow-[0_10px_28px_rgba(15,18,36,0.045)]">
      {/* Row 1: Segmented Room Type Track + View Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div
          className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1"
          role="tablist"
          aria-label="Filter by room type"
        >
          <TypeTab
            label="All"
            count={rooms.length}
            active={typeFilter === "all"}
            onClick={() => onTypeFilter("all")}
          />
          {hotelRoomTypeOptions.map((type) => (
            <TypeTab
              key={type}
              label={type}
              count={rooms.filter((r) => r.roomType === type).length}
              active={typeFilter === type}
              onClick={() => onTypeFilter(type)}
            />
          ))}
        </div>

        <div
          className="inline-flex h-9 items-center rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1"
          role="group"
          aria-label="Rooms view mode"
        >
          <button
            type="button"
            onClick={() => onViewMode("cards")}
            aria-label="Cards view"
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${
              viewMode === "cards"
                ? "bg-white text-[#13162b] shadow-sm"
                : "text-[#64748b] hover:text-[#13162b]"
            }`}
          >
            <IconGrid className="h-3.5 w-3.5" />
            Cards
          </button>
          <button
            type="button"
            onClick={() => onViewMode("table")}
            aria-label="Table view"
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${
              viewMode === "table"
                ? "bg-white text-[#13162b] shadow-sm"
                : "text-[#64748b] hover:text-[#13162b]"
            }`}
          >
            <IconList className="h-3.5 w-3.5" />
            Table
          </button>
        </div>
      </div>

      {/* Row 2: Search + Filters */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[#eef1f8] bg-[#fcfdff] px-4 py-3">
        <label className="relative min-w-[210px] flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]">
            <IconSearch className="h-3.5 w-3.5" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search room, type, floor, bed, Wi-Fi, or status…"
            className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white pl-8 pr-3 text-xs font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:ring-4 focus:ring-[#6d5efc]/12"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={stayFilter}
            aria-label="Filter by stay status"
            onChange={(e) => onStayFilter(e.target.value as RoomStayFilter)}
            className={selectCls}
          >
            <option value="all">All statuses</option>
            <option value="vacant">Vacant</option>
            <option value="occupied">Occupied</option>
            <option value="ooo">Out of order</option>
          </select>

          <select
            value={hkFilter}
            aria-label="Filter by housekeeping"
            onChange={(e) => onHkFilter(e.target.value as RoomHkFilter)}
            className={selectCls}
          >
            <option value="all">All housekeeping</option>
            <option value="ready">Ready</option>
            <option value="needs_cleaning">Needs cleaning</option>
            <option value="cleaning">Cleaning</option>
            <option value="dirty">Dirty</option>
          </select>

          <select
            value={sort}
            aria-label="Sort rooms"
            onChange={(e) => onSort(e.target.value as RoomSort)}
            className={selectCls}
          >
            <option value="number">Room number</option>
            <option value="rate_desc">Rate: High → Low</option>
            <option value="rate_asc">Rate: Low → High</option>
          </select>

          {hasFilters ? (
            <button
              type="button"
              onClick={onReset}
              className="h-9 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-bold text-[#64748b] transition hover:bg-[#f8fafc] hover:text-[#13162b]"
            >
              Reset
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function TypeTab({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${
        active
          ? "bg-[#13162b] text-white shadow-[0_4px_12px_rgba(19,22,43,0.2)]"
          : "text-[#525c73] hover:bg-white/70 hover:text-[#13162b]"
      }`}
    >
      <span>{label}</span>
      <span
        className={`inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none ${
          active ? "bg-white/20 text-white" : "bg-white text-[#64748b]"
        }`}
      >
        {count}
      </span>
    </button>
  );
}
