"use client";

import type { RefObject } from "react";
import type { GuestFilter, GuestSort, GuestViewMode } from "@/components/hotel/hotel-guests-utils";
import { IconClose, IconGrid, IconList, IconSearch } from "@/components/hotel/HotelOwnerGuestIcons";

export type GuestFilterCounts = Record<GuestFilter, number>;

const FILTER_OPTIONS: { id: GuestFilter; label: string }[] = [
  { id: "all", label: "All guests" },
  { id: "active", label: "Staying now" },
  { id: "upcoming", label: "Upcoming" },
  { id: "repeat", label: "Repeat" },
  { id: "missing_phone", label: "Missing mobile" },
];

export function HotelOwnerGuestsToolbar({
  searchRef,
  query,
  filter,
  sort,
  viewMode,
  counts,
  filteredTotal,
  onQueryChange,
  onFilterChange,
  onSortChange,
  onViewModeChange,
  onClearAll,
}: {
  searchRef: RefObject<HTMLInputElement | null>;
  query: string;
  filter: GuestFilter;
  sort: GuestSort;
  viewMode: GuestViewMode;
  counts: GuestFilterCounts;
  filteredTotal: number;
  onQueryChange: (next: string) => void;
  onFilterChange: (next: GuestFilter) => void;
  onSortChange: (next: GuestSort) => void;
  onViewModeChange: (next: GuestViewMode) => void;
  onClearAll: () => void;
}) {
  const hasFilters = Boolean(query.trim()) || filter !== "all";

  return (
    <section className="ho-card space-y-4 p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-0 flex-1 lg:max-w-md">
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b93a7]" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search name, mobile, email, or room…"
            aria-label="Search guests"
            className="h-11 w-full rounded-xl border border-[#e2e8f2] bg-[#fbfcfe] pl-10 pr-16 text-sm font-medium text-[#13162b] placeholder:text-[#94a3b8] transition focus:border-[#6d5efc] focus:bg-white"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#64748b] transition hover:bg-[#eef2f7] hover:text-[#13162b]"
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-[#e2e8f2] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#94a3b8] sm:inline-block">
              /
            </kbd>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748b]">
            <span className="hidden sm:inline">Sort</span>
            <select
              value={sort}
              aria-label="Sort guests"
              onChange={(e) => onSortChange(e.target.value as GuestSort)}
              className="h-10 rounded-xl border border-[#e2e8f2] bg-white px-3 text-xs font-bold text-[#1e293b] transition hover:border-[#cbd5e1]"
            >
              <option value="stays">Most stays</option>
              <option value="spend">Highest spend</option>
              <option value="recent">Latest visit</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </label>

          <div
            className="inline-flex h-10 items-center rounded-xl border border-[#e2e8f2] bg-[#f4f6fb] p-1"
            role="group"
            aria-label="Guest list view mode"
          >
            <button
              type="button"
              onClick={() => onViewModeChange("cards")}
              aria-pressed={viewMode === "cards"}
              title="Card view"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition ${
                viewMode === "cards"
                  ? "bg-white text-[#13162b] shadow-[0_2px_8px_rgba(19,22,43,0.08)]"
                  : "text-[#64748b] hover:text-[#13162b]"
              }`}
            >
              <IconGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cards</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("table")}
              aria-pressed={viewMode === "table"}
              title="Table view"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition ${
                viewMode === "table"
                  ? "bg-white text-[#13162b] shadow-[0_2px_8px_rgba(19,22,43,0.08)]"
                  : "text-[#64748b] hover:text-[#13162b]"
              }`}
            >
              <IconList className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f0f2f8] pt-3.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter guests">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            const count = counts[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onFilterChange(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] text-white shadow-[0_6px_14px_rgba(109,94,252,0.28)]"
                    : "border border-[#e6eaf3] bg-white text-[#475569] hover:border-[#c7d2fe] hover:bg-[#f8f9ff]"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-[#f1f5f9] text-[#64748b]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#8b93a7]">
          <span className="tabular-nums">
            {filteredTotal} {filteredTotal === 1 ? "result" : "results"}
          </span>
          {hasFilters ? (
            <button
              type="button"
              onClick={onClearAll}
              className="rounded-full border border-[#e2e8f2] bg-[#f8fafc] px-2.5 py-1 text-[11px] font-bold text-[#4f46e5] transition hover:border-[#c7d2fe] hover:bg-[#eef2ff]"
            >
              Reset
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
