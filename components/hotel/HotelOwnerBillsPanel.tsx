"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BillHistoryRecord } from "@/lib/hotel-bill-history";
import type { OpenBillRecord } from "@/lib/hotel-bills-open";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import { HotelSendBillModal, type SendBillTarget } from "@/components/hotel/HotelSendBillModal";
import { HoEmpty, HoNotice } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import {
  computeBillKpis,
  filterAndSortBills,
  normalizeArchivedBill,
  normalizeOpenBill,
  resolveBillDatePreset,
  type BillDatePreset,
  type BillPayFilter,
  type BillScope,
  type BillSort,
  type BillViewMode,
  type UnifiedBill,
} from "@/components/hotel/hotel-bills-utils";
import {
  billToSendTarget,
  exportBillsCsv,
  printUnifiedBill,
} from "@/components/hotel/hotel-bills-actions";
import { HotelOwnerBillsHero } from "@/components/hotel/HotelOwnerBillsHero";
import { HotelOwnerBillsMixBar } from "@/components/hotel/HotelOwnerBillsMixBar";
import { HotelOwnerBillsToolbar } from "@/components/hotel/HotelOwnerBillsToolbar";
import { HotelOwnerBillCard } from "@/components/hotel/HotelOwnerBillCard";
import { HotelOwnerBillsTable } from "@/components/hotel/HotelOwnerBillsTable";
import { HotelOwnerBillDrawer } from "@/components/hotel/HotelOwnerBillDrawer";
import { HotelOwnerGstModal } from "@/components/hotel/HotelOwnerGstModal";

export type HotelOwnerBillRow = {
  roomToken: string;
  roomLabel: string;
  stayPhase: string;
  guestNameMasked: string;
  grandTotalLabel: string;
  remainingLabel: string;
  remaining: number;
  settled: boolean;
  settledToday: boolean;
};

function BillSkeletonList() {
  return (
    <div className="space-y-3" aria-label="Loading bills">
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="flex animate-pulse items-center justify-between gap-4 rounded-2xl border border-[#e7ebf4] bg-white p-5">
          <div className="space-y-2"><div className="h-4 w-44 rounded bg-[#eef1f7]" /><div className="h-3 w-64 rounded bg-[#f2f4f9]" /></div>
          <div className="h-8 w-28 rounded-full bg-[#ede9fe]" />
        </div>
      ))}
    </div>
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

function dateRangeText(preset: BillDatePreset, from: string, to: string) {
  if (preset === "today") return "Today (IST)";
  if (preset === "7d") return "Last 7 days";
  if (preset === "month") return "This month";
  if (preset === "last_month") return "Last month";
  if (from || to) return `${from || "Start"} → ${to || "Now"}`;
  return "All time";
}

export function HotelOwnerBillsPanel({
  slug,
  hotelName,
  bills,
  onOpenStays,
}: {
  slug: string;
  hotelName: string;
  bills: HotelOwnerBillRow[];
  onOpenStays: () => void;
}) {
  const [scope, setScope] = useState<BillScope>("all");
  const [datePreset, setDatePreset] = useState<BillDatePreset>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [payFilter, setPayFilter] = useState<BillPayFilter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<BillSort>("newest");
  const [viewMode, setViewMode] = useState<BillViewMode>("cards");

  const [historyRaw, setHistoryRaw] = useState<BillHistoryRecord[]>([]);
  const [openRaw, setOpenRaw] = useState<OpenBillRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [error, setError] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState(0);

  const [selectedBill, setSelectedBill] = useState<UnifiedBill | null>(null);
  const [sendTarget, setSendTarget] = useState<SendBillTarget | null>(null);
  const [showGst, setShowGst] = useState(false);
  const [toast, setToast] = useState("");

  const searchRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const loadBills = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ slug, includeOpen: "1" });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/hotel-owner/bills?${params.toString()}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ bills?: BillHistoryRecord[]; openBills?: OpenBillRecord[] }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't load bills right now."));
        return;
      }
      setHistoryRaw(data.bills || []);
      setOpenRaw(data.openBills || []);
      setError("");
      setLastSyncedAt(Date.now());
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setLoading(false);
      setLoadedOnce(true);
    }
  }, [slug, from, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBills();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [loadBills]);

  const openBills = useMemo(() => openRaw.map(normalizeOpenBill), [openRaw]);
  const archivedBills = useMemo(
    () => historyRaw.map((record) => normalizeArchivedBill(record)),
    [historyRaw],
  );

  const fallbackOpenCount = useMemo(
    () => bills.filter((b) => b.stayPhase === "active" && !b.settled).length,
    [bills],
  );
  const kpis = useMemo(() => {
    const computed = computeBillKpis(openBills, archivedBills);
    if (!loadedOnce && computed.openCount === 0 && fallbackOpenCount > 0) {
      return {
        ...computed,
        openCount: fallbackOpenCount,
        openDue: bills.filter((b) => b.stayPhase === "active" && !b.settled).reduce((s, b) => s + b.remaining, 0),
      };
    }
    return computed;
  }, [openBills, archivedBills, loadedOnce, fallbackOpenCount, bills]);

  const filtered = useMemo(
    () => filterAndSortBills(openBills, archivedBills, { scope, payFilter, query, sort }),
    [openBills, archivedBills, scope, payFilter, query, sort],
  );

  const scopeCounts = useMemo(
    () => ({
      all: openBills.length + archivedBills.length,
      open: openBills.length,
      today: archivedBills.filter((b) => b.settledToday).length,
      archived: archivedBills.length,
    }),
    [openBills, archivedBills],
  );

  const pager = usePagination(filtered, 10, `${slug}:${scope}:${payFilter}:${query}:${sort}:${from}:${to}`);
  const hasFilters = Boolean(query.trim() || from || to || payFilter !== "all" || scope !== "all");

  const handleDatePreset = (preset: Exclude<BillDatePreset, "custom">) => {
    setDatePreset(preset);
    const next = resolveBillDatePreset(preset);
    setFrom(next.from);
    setTo(next.to);
  };

  const handleReset = () => {
    setScope("all");
    setDatePreset("all");
    setFrom("");
    setTo("");
    setPayFilter("all");
    setQuery("");
    setSort("newest");
  };

  const handlePrint = (bill: UnifiedBill) => {
    if (!printUnifiedBill(bill, hotelName)) {
      setError("Couldn't open the bill print view.");
    }
  };

  const handleSend = (bill: UnifiedBill) => {
    setSendTarget(billToSendTarget(slug, hotelName, bill));
  };

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(label);
    } catch {
      showToast("Copy failed — please select and copy manually");
    }
  };

  const handleExport = () => {
    if (filtered.length === 0) return;
    exportBillsCsv(filtered, hotelName);
    showToast(`Exported ${filtered.length} bill${filtered.length === 1 ? "" : "s"} to CSV`);
  };

  return (
    <div className="space-y-5">
      <HotelOwnerBillsHero
        hotelName={hotelName}
        kpis={kpis}
        dateRangeLabel={dateRangeText(datePreset, from, to)}
        loading={loading}
        canExport={filtered.length > 0}
        exportCount={filtered.length}
        lastSyncedLabel={formatSyncTime(lastSyncedAt)}
        onRefresh={() => void loadBills()}
        onExport={handleExport}
        onOpenGst={() => setShowGst(true)}
        onOpenStays={onOpenStays}
      />

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      <HotelOwnerBillsMixBar
        mix={kpis.mix}
        archivedRevenue={kpis.archivedRevenue}
        archivedCount={kpis.archivedCount}
        activePayFilter={payFilter}
        onSelectPayFilter={setPayFilter}
      />

      <HotelOwnerBillsToolbar
        searchRef={searchRef}
        scope={scope}
        counts={scopeCounts}
        datePreset={datePreset}
        from={from}
        to={to}
        payFilter={payFilter}
        query={query}
        sort={sort}
        viewMode={viewMode}
        hasFilters={hasFilters}
        onScope={setScope}
        onDatePreset={handleDatePreset}
        onFrom={(v) => { setDatePreset("custom"); setFrom(v); }}
        onTo={(v) => { setDatePreset("custom"); setTo(v); }}
        onPayFilter={setPayFilter}
        onQuery={setQuery}
        onSort={setSort}
        onViewMode={setViewMode}
        onReset={handleReset}
      />

      {!loadedOnce && loading ? (
        <BillSkeletonList />
      ) : filtered.length === 0 ? (
        <div className="space-y-3">
          <HoEmpty
            title={hasFilters ? "No bills match these filters" : "No bills recorded yet"}
            detail={
              hasFilters
                ? "Try clearing your search, date range, or payment mode filter."
                : "Active open stays and settled invoices will appear here automatically."
            }
          />
          {hasFilters ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-full bg-[#13162b] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
              >
                Clear all filters
              </button>
            </div>
          ) : null}
        </div>
      ) : viewMode === "table" ? (
        <HotelOwnerBillsTable
          slug={slug}
          bills={pager.paged}
          onPreview={setSelectedBill}
          onPrint={handlePrint}
          onSend={handleSend}
        />
      ) : (
        <div className="space-y-3">
          {pager.paged.map((bill) => (
            <HotelOwnerBillCard
              key={bill.uid}
              slug={slug}
              hotelName={hotelName}
              bill={bill}
              onPreview={setSelectedBill}
              onPrint={handlePrint}
              onSend={handleSend}
            />
          ))}
        </div>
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
          itemLabel="bills"
        />
      ) : null}

      {selectedBill ? (
        <HotelOwnerBillDrawer
          slug={slug}
          hotelName={hotelName}
          bill={selectedBill}
          onClose={() => setSelectedBill(null)}
          onPrint={handlePrint}
          onSend={handleSend}
          onOpenStays={() => {
            setSelectedBill(null);
            onOpenStays();
          }}
          onCopy={(v, lbl) => void handleCopy(v, lbl)}
        />
      ) : null}

      {showGst ? (
        <HotelOwnerGstModal slug={slug} hotelName={hotelName} onClose={() => setShowGst(false)} />
      ) : null}

      {sendTarget ? (
        <HotelSendBillModal target={sendTarget} onClose={() => setSendTarget(null)} />
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[60] rounded-full bg-[#13162b] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_14px_32px_rgba(15,23,42,0.3)]"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
