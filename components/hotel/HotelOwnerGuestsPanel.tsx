"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HotelGuestProfile } from "@/lib/hotel-guests";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import {
  exportGuestsCsv,
  filterAndSortGuests,
  matchesGuestFilter,
  type GuestFilter,
  type GuestSort,
  type GuestViewMode,
} from "@/components/hotel/hotel-guests-utils";
import { HotelOwnerGuestsHero, type GuestStats } from "@/components/hotel/HotelOwnerGuestsHero";
import {
  HotelOwnerGuestsToolbar,
  type GuestFilterCounts,
} from "@/components/hotel/HotelOwnerGuestsToolbar";
import {
  HotelOwnerGuestCard,
  HotelOwnerGuestsTable,
} from "@/components/hotel/HotelOwnerGuestCard";
import { HotelOwnerGuestDrawer } from "@/components/hotel/HotelOwnerGuestDrawer";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";

function GuestSkeletonList() {
  return (
    <ul className="space-y-3" aria-label="Loading guests">
      {[0, 1, 2].map((idx) => (
        <li
          key={idx}
          className="flex animate-pulse items-center justify-between gap-4 rounded-2xl border border-[#e8ecf4] bg-white p-5"
        >
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-[#eef1f7]" />
            <div className="space-y-2">
              <div className="h-4 w-40 rounded-md bg-[#eef1f7]" />
              <div className="h-3 w-56 rounded-md bg-[#f2f4f9]" />
              <div className="h-5 w-44 rounded-lg bg-[#f4f6fb]" />
            </div>
          </div>
          <div className="hidden gap-2 sm:flex">
            <div className="h-9 w-20 rounded-full bg-[#f2f4f9]" />
            <div className="h-9 w-24 rounded-full bg-[#eef7f1]" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function formatSyncTime(ms: number) {
  if (!ms) return "";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(ms));
}

export function HotelOwnerGuestsPanel({ slug, hotelName }: { slug: string; hotelName: string }) {
  const [guests, setGuests] = useState<HotelGuestProfile[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<GuestFilter>("all");
  const [sort, setSort] = useState<GuestSort>("stays");
  const [viewMode, setViewMode] = useState<GuestViewMode>("cards");
  const [loading, setLoading] = useState(true);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [error, setError] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState("");
  const [toast, setToast] = useState("");

  const searchRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const params = new URLSearchParams({ slug });
      const res = await fetch(`/api/hotel-owner/guests?${params.toString()}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ guests?: HotelGuestProfile[] }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't load the guest directory right now."));
        return;
      }
      setGuests(data.guests || []);
      setError("");
      setLastSyncedAt(Date.now());
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setLoading(false);
      setLoadedOnce(true);
    }
  }, [slug]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return;
      if (selectedKey) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedKey]);

  const handleCopy = useCallback(
    async (value: string, label: string, id: string) => {
      let ok = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(value);
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (!ok) {
        try {
          const area = document.createElement("textarea");
          area.value = value;
          area.setAttribute("readonly", "");
          area.className = "fixed left-[-9999px] top-0 opacity-0";
          document.body.appendChild(area);
          area.select();
          ok = document.execCommand("copy");
          document.body.removeChild(area);
        } catch {
          ok = false;
        }
      }
      if (ok) {
        setCopiedKey(id);
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopiedKey(""), 1600);
        showToast(label);
      } else {
        showToast("Couldn't copy automatically");
      }
    },
    [showToast],
  );

  const stats = useMemo<GuestStats>(() => {
    let active = 0;
    let upcoming = 0;
    let repeat = 0;
    let reachable = 0;
    let totalSpent = 0;
    let totalStays = 0;
    for (const g of guests) {
      if (g.activeNow) active += 1;
      if (g.upcomingBookings > 0) upcoming += 1;
      if (g.repeat) repeat += 1;
      if (g.phone) reachable += 1;
      totalSpent += g.totalSpent || 0;
      totalStays += g.totalStays || 0;
    }
    return { total: guests.length, active, upcoming, repeat, reachable, totalSpent, totalStays };
  }, [guests]);

  const counts = useMemo<GuestFilterCounts>(() => {
    return {
      all: guests.length,
      active: guests.filter((g) => matchesGuestFilter(g, "active")).length,
      upcoming: guests.filter((g) => matchesGuestFilter(g, "upcoming")).length,
      repeat: guests.filter((g) => matchesGuestFilter(g, "repeat")).length,
      missing_phone: guests.filter((g) => matchesGuestFilter(g, "missing_phone")).length,
    };
  }, [guests]);

  const filtered = useMemo(
    () => filterAndSortGuests(guests, query, filter, sort),
    [guests, query, filter, sort],
  );

  const selectedGuest = useMemo(
    () => (selectedKey ? guests.find((g) => g.key === selectedKey) || null : null),
    [guests, selectedKey],
  );

  const pager = usePagination(filtered, 10, `${slug}:${query}:${filter}:${sort}`);
  const hasActiveFilter = Boolean(query.trim()) || filter !== "all";

  const handleExport = () => {
    if (filtered.length === 0) return;
    exportGuestsCsv(filtered, hotelName || slug);
    showToast(`Exported ${filtered.length} ${filtered.length === 1 ? "guest" : "guests"} to CSV`);
  };

  return (
    <div className="space-y-4 pb-8">
      <HotelOwnerGuestsHero
        hotelName={hotelName}
        stats={stats}
        loading={loading}
        canExport={filtered.length > 0}
        exportCount={filtered.length}
        lastSyncedLabel={formatSyncTime(lastSyncedAt)}
        onRefresh={() => void load()}
        onExport={handleExport}
      />

      <HotelOwnerGuestsToolbar
        searchRef={searchRef}
        query={query}
        filter={filter}
        sort={sort}
        viewMode={viewMode}
        counts={counts}
        filteredTotal={filtered.length}
        onQueryChange={setQuery}
        onFilterChange={setFilter}
        onSortChange={setSort}
        onViewModeChange={setViewMode}
        onClearAll={() => {
          setQuery("");
          setFilter("all");
        }}
      />

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <HoNotice tone="error">{error}</HoNotice>
          </div>
          <button type="button" onClick={() => void load()} className="ho-btn-ghost ho-btn-sm">
            Retry
          </button>
        </div>
      ) : null}

      {toast ? <HoNotice tone="ok">{toast}</HoNotice> : null}

      {loading && !loadedOnce ? (
        <GuestSkeletonList />
      ) : filtered.length === 0 ? (
        <div className="ho-card ho-empty">
          <p>{hasActiveFilter ? "No guests match this filter" : "No guests yet"}</p>
          <span>
            {hasActiveFilter
              ? "Try a different search keyword or reset the segment filter."
              : "Booked, checked-in, and settled guests will appear here automatically."}
          </span>
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
              className="ho-btn-ghost ho-btn-sm mt-4"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      ) : viewMode === "table" ? (
        <HotelOwnerGuestsTable
          guests={pager.paged}
          hotelName={hotelName}
          onSelect={(guest) => setSelectedKey(guest.key)}
        />
      ) : (
        <ul className="space-y-3">
          {pager.paged.map((guest) => (
            <HotelOwnerGuestCard
              key={guest.key}
              guest={guest}
              hotelName={hotelName}
              copiedKey={copiedKey}
              onCopy={(value, label, id) => void handleCopy(value, label, id)}
              onSelect={(item) => setSelectedKey(item.key)}
            />
          ))}
        </ul>
      )}

      {filtered.length > 0 ? (
        <HoPagination
          page={pager.page}
          pageSize={pager.pageSize}
          total={pager.total}
          totalPages={pager.totalPages}
          pageSizeOptions={[10, 20, 50]}
          onPage={pager.setPage}
          onPageSize={pager.setPageSize}
          itemLabel="guests"
        />
      ) : null}

      {selectedGuest ? (
        <HotelOwnerGuestDrawer
          guest={selectedGuest}
          hotelName={hotelName}
          onClose={() => setSelectedKey(null)}
          onCopy={(value, label, id) => void handleCopy(value, label, id)}
        />
      ) : null}
    </div>
  );
}
