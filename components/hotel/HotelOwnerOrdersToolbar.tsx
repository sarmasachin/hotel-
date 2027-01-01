"use client";

import type { OrderSource } from "@/components/hotel/HotelOwnerOrderCard";
import type { OrderPayFilter, OrderSort, OrderViewMode } from "@/components/hotel/hotel-orders-utils";
import { IconGrid, IconList, IconSearch } from "@/components/hotel/HotelOwnerBillsIcons";

export type OrderStageFilter = "active" | "ready" | "served";
export type OrderSourceFilter = "all" | OrderSource;

export function HotelOwnerOrdersToolbar({
  sourceFilter,
  filter,
  viewMode,
  query,
  payFilter,
  sort,
  sourceCounts,
  counts,
  hasFilters,
  onSourceFilter,
  onFilter,
  onViewMode,
  onQuery,
  onPayFilter,
  onSort,
  onReset,
}: {
  sourceFilter: OrderSourceFilter;
  filter: OrderStageFilter;
  viewMode: OrderViewMode;
  query: string;
  payFilter: OrderPayFilter;
  sort: OrderSort;
  sourceCounts: { all: number; room: number; dinein: number; takeaway: number; delivery: number };
  counts: { active: number; ready: number; served: number };
  hasFilters: boolean;
  onSourceFilter: (v: OrderSourceFilter) => void;
  onFilter: (v: OrderStageFilter) => void;
  onViewMode: (v: OrderViewMode) => void;
  onQuery: (v: string) => void;
  onPayFilter: (v: OrderPayFilter) => void;
  onSort: (v: OrderSort) => void;
  onReset: () => void;
}) {
  const sources: [OrderSourceFilter, string, number][] = [
    ["all", "All", sourceCounts.all],
    ["room", "Room service", sourceCounts.room],
    ["dinein", "Dining tables", sourceCounts.dinein],
    ["takeaway", "Takeaway", sourceCounts.takeaway],
    ["delivery", "Delivery", sourceCounts.delivery],
  ];

  const stages: [OrderStageFilter, string, number][] = [
    ["active", "Active", counts.active],
    ["ready", "Ready", counts.ready],
    ["served", "Served", counts.served],
  ];

  const selectCls =
    "h-9 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] outline-none hover:border-[#c7d2fe] focus:border-[#6d5efc]";

  return (
    <section className="overflow-hidden rounded-[22px] border border-[#e4e9f5] bg-white shadow-[0_10px_28px_rgba(15,18,36,0.045)]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1" role="group" aria-label="Order source filter">
          {sources.map(([id, label, count]) => {
            const active = sourceFilter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSourceFilter(id)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${
                  active ? "bg-[#13162b] text-white shadow-sm" : "text-[#525c73] hover:bg-white/70 hover:text-[#13162b]"
                }`}
              >
                <span>{label}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none ${active ? "bg-white/20 text-white" : "bg-white text-[#64748b]"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "list" ? (
            <div className="inline-flex items-center gap-0.5 rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1" role="tablist" aria-label="Order stage filter">
              {stages.map(([id, label, count]) => {
                const active = filter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onFilter(id)}
                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${
                      active ? "bg-[#6d5efc] text-white shadow-sm" : "text-[#525c73] hover:bg-white/70 hover:text-[#13162b]"
                    }`}
                  >
                    <span>{label}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none ${active ? "bg-white/20 text-white" : "bg-white text-[#64748b]"}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="inline-flex h-9 items-center rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1" role="group" aria-label="View mode">
            <button
              type="button"
              onClick={() => onViewMode("list")}
              className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition ${
                viewMode === "list" ? "bg-white text-[#13162b] shadow-sm" : "text-[#64748b]"
              }`}
            >
              <IconList className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => onViewMode("board")}
              className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition ${
                viewMode === "board" ? "bg-white text-[#13162b] shadow-sm" : "text-[#64748b]"
              }`}
            >
              <IconGrid className="h-3.5 w-3.5" />
              KDS Board
            </button>
          </div>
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
            placeholder="Search order #, room, table, guest, or item…"
            className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white pl-8 pr-3 text-xs font-medium text-[#13162b] outline-none placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:ring-4 focus:ring-[#6d5efc]/12"
          />
        </label>
        <select value={payFilter} aria-label="Payment filter" onChange={(e) => onPayFilter(e.target.value as OrderPayFilter)} className={selectCls}>
          <option value="all">All payments</option>
          <option value="room_charge">Room charge</option>
          <option value="unpaid">Unpaid</option>
          <option value="claim">UPI claimed</option>
          <option value="paid">Paid</option>
        </select>
        <select value={sort} aria-label="Sort orders" onChange={(e) => onSort(e.target.value as OrderSort)} className={selectCls}>
          <option value="oldest">Oldest first (FIFO)</option>
          <option value="newest">Newest first</option>
          <option value="amount_desc">Highest amount</option>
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
