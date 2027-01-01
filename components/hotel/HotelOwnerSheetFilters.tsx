"use client";

import { addDateKey } from "@/lib/hotel-booking-dates";
import type {
  SheetSort,
  SheetSourceFilter,
  SheetStatusFilter,
  SheetViewTab,
} from "@/components/hotel/hotel-sheet-utils";
import { IconSearch } from "@/components/hotel/HotelOwnerBillsIcons";

const WINDOW_OPTIONS = [7, 14, 30] as const;

const STATUS_PILLS: { key: SheetStatusFilter; label: string }[] = [
  { key: "all", label: "All statuses" },
  { key: "available", label: "Free" },
  { key: "booked", label: "Booked" },
  { key: "occupied", label: "Occupied" },
  { key: "checkout", label: "Checkout" },
  { key: "blocked", label: "OOO" },
];

export function HotelOwnerSheetFilters({
  today,
  rangeStart,
  selectedDay,
  windowDays,
  roomTypes,
  roomType,
  status,
  source,
  query,
  sort,
  view,
  counts,
  hasFilters,
  onRangeStart,
  onSelectedDay,
  onWindowDays,
  onRoomType,
  onStatus,
  onSource,
  onQuery,
  onSort,
  onView,
  onReset,
}: {
  today: string;
  rangeStart: string;
  selectedDay: string;
  windowDays: number;
  roomTypes: string[];
  roomType: string;
  status: SheetStatusFilter;
  source: SheetSourceFilter;
  query: string;
  sort: SheetSort;
  view: SheetViewTab;
  counts: { day: number; upcoming: number; pending: number; cancelled: number };
  hasFilters: boolean;
  onRangeStart: (v: string) => void;
  onSelectedDay: (v: string) => void;
  onWindowDays: (v: number) => void;
  onRoomType: (v: string) => void;
  onStatus: (v: SheetStatusFilter) => void;
  onSource: (v: SheetSourceFilter) => void;
  onQuery: (v: string) => void;
  onSort: (v: SheetSort) => void;
  onView: (v: SheetViewTab) => void;
  onReset: () => void;
}) {
  const tabs: { key: SheetViewTab; label: string; count: number; warn?: boolean }[] = [
    { key: "day", label: "Day view", count: counts.day },
    { key: "upcoming", label: "Upcoming", count: counts.upcoming },
    { key: "pending", label: "Pending", count: counts.pending, warn: counts.pending > 0 },
    { key: "cancelled", label: "Cancelled", count: counts.cancelled },
  ];

  const selectCls =
    "h-9 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 text-xs font-semibold text-[#334155] outline-none transition hover:border-[#c7d2fe] hover:bg-white focus:border-[#6d5efc] focus:bg-white";

  return (
    <section className="overflow-hidden rounded-[22px] border border-[#e4e9f5] bg-white shadow-[0_10px_28px_rgba(15,18,36,0.045)]">
      {/* Band 1: View Tabs + Calendar Controls (razor-straight single row on desktop) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 xl:flex-nowrap">
        <div
          className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1"
          role="tablist"
          aria-label="Booking views"
        >
          {tabs.map((item) => {
            const active = view === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onView(item.key)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#13162b] text-white shadow-[0_4px_12px_rgba(19,22,43,0.22)]"
                    : "text-[#525c73] hover:bg-white/70 hover:text-[#13162b]"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none ${
                    active
                      ? "bg-white/20 text-white"
                      : item.warn
                        ? "bg-amber-100 text-amber-800"
                        : "bg-white text-[#64748b]"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
          <div
            className="inline-flex h-9 items-center rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1"
            role="group"
            aria-label="Calendar days"
          >
            {WINDOW_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onWindowDays(d)}
                className={`h-7 rounded-full px-2.5 text-[11px] font-bold transition ${
                  windowDays === d
                    ? "bg-[#6d5efc] text-white shadow-[0_4px_10px_rgba(109,94,252,0.3)]"
                    : "text-[#64748b] hover:text-[#13162b]"
                }`}
              >
                {d}D
              </button>
            ))}
          </div>

          <span className="hidden h-5 w-px bg-[#e4e9f5] xl:block" aria-hidden />

          <div className="inline-flex h-9 items-center rounded-full border border-[#e7ebf4] bg-[#f8fafc] p-0.5">
            <button
              type="button"
              onClick={() => onRangeStart(addDateKey(rangeStart, -7))}
              aria-label="Previous 7 days"
              className="inline-flex h-8 items-center rounded-full px-2.5 text-xs font-bold text-[#334155] transition hover:bg-white hover:text-[#13162b]"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() => { onRangeStart(today); onSelectedDay(today); }}
              className="inline-flex h-8 items-center rounded-full bg-[#13162b] px-3 text-xs font-bold text-white shadow-sm transition hover:opacity-90"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => onRangeStart(addDateKey(rangeStart, 7))}
              aria-label="Next 7 days"
              className="inline-flex h-8 items-center rounded-full px-2.5 text-xs font-bold text-[#334155] transition hover:bg-white hover:text-[#13162b]"
            >
              Next →
            </button>
          </div>

          <label className="ho-sheet-jump">
            <span className="ho-sheet-jump-label">Date</span>
            <span className="ho-sheet-jump-date">
              {selectedDay.slice(8, 10)}-{selectedDay.slice(5, 7)}-{selectedDay.slice(0, 4)}
            </span>
            <input
              type="date"
              value={selectedDay}
              aria-label="Jump to date"
              onClick={(event) => {
                try { event.currentTarget.showPicker(); } catch { event.currentTarget.focus(); }
              }}
              onChange={(event) => {
                const next = event.target.value;
                if (!next) return;
                onSelectedDay(next);
                onRangeStart(next);
              }}
            />
          </label>
        </div>
      </div>

      {/* Band 2: Clean Search + Aligned Filter Controls */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[#eef1f8] bg-[#fcfdff] px-4 py-3">
        <label className="relative min-w-[210px] flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]">
            <IconSearch className="h-3.5 w-3.5" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search guest, mobile, room, agent, ID…"
            className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-white pl-8 pr-3 text-xs font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:ring-4 focus:ring-[#6d5efc]/12"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          {roomTypes.length > 0 ? (
            <select
              value={roomType}
              aria-label="Filter by room type"
              onChange={(e) => onRoomType(e.target.value)}
              className={selectCls}
            >
              <option value="all">All room types</option>
              {roomTypes.map((rt) => (
                <option key={rt} value={rt}>{rt}</option>
              ))}
            </select>
          ) : null}

          <select
            value={status}
            aria-label="Filter by room status"
            onChange={(e) => onStatus(e.target.value as SheetStatusFilter)}
            className={selectCls}
          >
            {STATUS_PILLS.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>

          <select
            value={source}
            aria-label="Filter by booking source"
            onChange={(e) => onSource(e.target.value as SheetSourceFilter)}
            className={selectCls}
          >
            <option value="all">All sources</option>
            <option value="direct">Direct</option>
            <option value="travel_agent">Travel agent</option>
          </select>

          {view !== "day" ? (
            <select
              value={sort}
              aria-label="Sort bookings"
              onChange={(e) => onSort(e.target.value as SheetSort)}
              className={selectCls}
            >
              <option value="checkin_asc">Check-in soonest</option>
              <option value="checkin_desc">Check-in latest</option>
              <option value="value_desc">Highest value</option>
              <option value="room">Room number</option>
            </select>
          ) : null}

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
