"use client";

import type { RefObject } from "react";
import type {
  BillDatePreset,
  BillPayFilter,
  BillScope,
  BillSort,
  BillViewMode,
} from "@/components/hotel/hotel-bills-utils";
import {
  IconGrid,
  IconList,
  IconSearch,
} from "@/components/hotel/HotelOwnerBillsIcons";

export type BillScopeCounts = {
  all: number;
  open: number;
  today: number;
  archived: number;
};

const SCOPE_ITEMS: { key: BillScope; label: string }[] = [
  { key: "all", label: "All bills" },
  { key: "open", label: "Open" },
  { key: "today", label: "Settled today" },
  { key: "archived", label: "Archived" },
];

const DATE_PRESETS: { key: Exclude<BillDatePreset, "custom">; label: string }[] = [
  { key: "all", label: "All time" },
  { key: "today", label: "Today" },
  { key: "7d", label: "7D" },
  { key: "month", label: "This month" },
  { key: "last_month", label: "Last month" },
];

export function HotelOwnerBillsToolbar({
  searchRef,
  scope,
  counts,
  datePreset,
  from,
  to,
  payFilter,
  query,
  sort,
  viewMode,
  hasFilters,
  onScope,
  onDatePreset,
  onFrom,
  onTo,
  onPayFilter,
  onQuery,
  onSort,
  onViewMode,
  onReset,
}: {
  searchRef: RefObject<HTMLInputElement | null>;
  scope: BillScope;
  counts: BillScopeCounts;
  datePreset: BillDatePreset;
  from: string;
  to: string;
  payFilter: BillPayFilter;
  query: string;
  sort: BillSort;
  viewMode: BillViewMode;
  hasFilters: boolean;
  onScope: (v: BillScope) => void;
  onDatePreset: (p: Exclude<BillDatePreset, "custom">) => void;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
  onPayFilter: (v: BillPayFilter) => void;
  onQuery: (v: string) => void;
  onSort: (v: BillSort) => void;
  onViewMode: (v: BillViewMode) => void;
  onReset: () => void;
}) {
  return (
    <section className="rounded-2xl border border-[#e7ebf4] bg-white p-4 shadow-[0_8px_24px_rgba(19,22,43,0.035)] space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Bill status filter">
          {SCOPE_ITEMS.map((item) => {
            const active = scope === item.key;
            const count = counts[item.key];
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onScope(item.key)}
                className={`inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#13162b] text-white shadow-[0_6px_14px_rgba(19,22,43,0.2)]"
                    : "border border-[#e7ebf4] bg-[#f8fafc] text-[#475569] hover:bg-[#eef2f7]"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-white text-[#64748b]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_PRESETS.map((preset) => {
            const active = datePreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => onDatePreset(preset.key)}
                className={`h-8 rounded-full px-3 text-[11px] font-semibold transition ${
                  active
                    ? "bg-[#6d5efc] text-white shadow-[0_4px_12px_rgba(109,94,252,0.28)]"
                    : "border border-[#e7ebf4] bg-white text-[#64748b] hover:bg-[#f8fafc] hover:text-[#13162b]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative min-w-[220px] flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]">
            <IconSearch className="h-4 w-4" />
          </span>
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search guest, mobile, room, bill ID…"
            className="h-10 w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] pl-9 pr-9 text-sm text-[#13162b] outline-none placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-[#e2e8f0] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#94a3b8] sm:inline-block">
            /
          </kbd>
        </label>

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={from}
            aria-label="From date"
            onChange={(e) => onFrom(e.target.value)}
            className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-medium text-[#334155] outline-none focus:border-[#6d5efc]"
          />
          <span className="text-xs text-[#94a3b8]">to</span>
          <input
            type="date"
            value={to}
            aria-label="To date"
            onChange={(e) => onTo(e.target.value)}
            className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-medium text-[#334155] outline-none focus:border-[#6d5efc]"
          />
        </div>

        <select
          value={payFilter}
          aria-label="Payment mode filter"
          onChange={(e) => onPayFilter(e.target.value as BillPayFilter)}
          className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] outline-none focus:border-[#6d5efc]"
        >
          <option value="all">All modes</option>
          <option value="upi">UPI</option>
          <option value="cash">Cash</option>
          <option value="card">Card</option>
          <option value="split">Split</option>
        </select>

        <select
          value={sort}
          aria-label="Sort bills"
          onChange={(e) => onSort(e.target.value as BillSort)}
          className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] outline-none focus:border-[#6d5efc]"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="amount_desc">Highest amount</option>
          <option value="amount_asc">Lowest amount</option>
          <option value="room">Room number</option>
        </select>

        <div className="inline-flex h-10 items-center rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-0.5" role="group" aria-label="View mode">
          <button
            type="button"
            onClick={() => onViewMode("cards")}
            aria-label="Cards view"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
              viewMode === "cards" ? "bg-white text-[#13162b] shadow-sm" : "text-[#64748b] hover:text-[#13162b]"
            }`}
          >
            <IconGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onViewMode("table")}
            aria-label="Ledger table view"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
              viewMode === "table" ? "bg-white text-[#13162b] shadow-sm" : "text-[#64748b] hover:text-[#13162b]"
            }`}
          >
            <IconList className="h-4 w-4" />
          </button>
        </div>

        {hasFilters ? (
          <button
            type="button"
            onClick={onReset}
            className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#64748b] transition hover:bg-[#f8fafc] hover:text-[#13162b]"
          >
            Reset
          </button>
        ) : null}
      </div>
    </section>
  );
}
