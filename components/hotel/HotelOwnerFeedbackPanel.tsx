"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { HoEmpty, HoNotice, HoPill } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import { IconSearch } from "@/components/hotel/HotelOwnerBillsIcons";
import { IconCheck, IconCopy, IconDownload, IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type FeedbackRow = {
  id: string;
  roomLabel: string;
  rating: number;
  comment: string;
  createdAt: number;
};

type FbFilter = "all" | "positive" | "low" | "commented";
type FbSort = "newest" | "high" | "low";

function formatWhen(at: number) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(at));
}

function roomCode(label: string) {
  const m = (label || "").match(/\d+[A-Za-z]?/);
  return m ? m[0] : (label || "RM").slice(0, 3).toUpperCase();
}

function csvCell(v: string | number) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadFeedbackCsv(rows: FeedbackRow[], slug: string) {
  const header = ["Date", "Room", "Rating", "Comment"];
  const body = rows.map((r) => [formatWhen(r.createdAt), r.roomLabel, r.rating, r.comment || ""]);
  const csv = [header, ...body].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug || "hotel"}-feedback.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function StarRow({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 24 24" className={`h-4 w-4 ${n <= rating ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200"}`} aria-hidden>
          <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5L2.6 9.3l6.5-.9L12 2.5z" />
        </svg>
      ))}
    </span>
  );
}

export function HotelOwnerFeedbackPanel({ slug }: { slug: string }) {
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [filter, setFilter] = useState<FbFilter>("all");
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [sort, setSort] = useState<FbSort>("newest");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [copiedId, setCopiedId] = useState("");
  const [toast, setToast] = useState("");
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
      const res = await fetch(`/api/hotel-owner/feedback?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ feedback?: FeedbackRow[] }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't load guest feedback right now. Please refresh."));
        setReady(true);
        return;
      }
      setRows(data.feedback || []);
      setError("");
      setReady(true);
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load guest feedback right now. Please check your connection."));
      setReady(true);
    } finally {
      if (showSpin) setLoading(false);
    }
  }, [slug]);

  useEffect(() => startClientPoll(() => load(false), 8000), [load]);

  const stats = useMemo(() => {
    const total = rows.length;
    const avg = total > 0 ? rows.reduce((s, r) => s + r.rating, 0) / total : 0;
    const positive = rows.filter((r) => r.rating >= 4).length;
    const low = rows.filter((r) => r.rating <= 3).length;
    const commented = rows.filter((r) => (r.comment || "").trim().length > 0).length;
    const dist = [5, 4, 3, 2, 1].map((star) => {
      const count = rows.filter((r) => Math.round(r.rating) === star).length;
      return { star, count, pct: total > 0 ? Math.round((count / total) * 100) : 0 };
    });
    const label = total === 0 ? "No reviews yet" : avg >= 4.5 ? "Exceptional" : avg >= 4 ? "Great score" : avg >= 3 ? "Needs polish" : "Urgent focus";
    return { total, avg, positive, low, commented, dist, label };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (starFilter !== null && Math.round(r.rating) !== starFilter) return false;
      if (filter === "positive" && r.rating < 4) return false;
      if (filter === "low" && r.rating > 3) return false;
      if (filter === "commented" && !(r.comment || "").trim()) return false;
      if (!q) return true;
      return [r.roomLabel, r.comment || ""].join(" ").toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => {
      if (sort === "high") return b.rating - a.rating || b.createdAt - a.createdAt;
      if (sort === "low") return a.rating - b.rating || b.createdAt - a.createdAt;
      return b.createdAt - a.createdAt;
    });
  }, [rows, filter, starFilter, query, sort]);

  const pager = usePagination(filtered, 8, `${slug}:${filter}:${starFilter ?? "all"}:${query}:${sort}`);
  const hasFilters = Boolean(query.trim() || filter !== "all" || starFilter !== null);

  const handleCopy = async (row: FeedbackRow) => {
    const text = `${row.roomLabel} · ${row.rating}/5 ★ — ${row.comment || "No comment"}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(row.id);
      showToast("Review copied");
      window.setTimeout(() => setCopiedId((prev) => (prev === row.id ? "" : prev)), 1500);
    } catch {
      showToast("Copy failed");
    }
  };

  if (!ready) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-3xl bg-[#e8ecf4]" />
        <div className="h-32 animate-pulse rounded-2xl bg-[#eef1f7]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="ho-hero ho-fb-hero space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="ho-hero-eyebrow"><span className="ho-hero-dot" />Guest Reputation Studio</span>
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-amber-200">
                Auto-sync 8s
              </span>
            </div>
            <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Guest feedback &amp; ratings
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Real-time ratings and comments collected directly from room QR pages after check-in.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <button
              type="button" disabled={filtered.length === 0}
              onClick={() => { downloadFeedbackCsv(filtered, slug); showToast(`Exported ${filtered.length} review(s)`); }}
              className="ho-hero-btn gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <IconDownload className="h-4 w-4" />
              Export CSV
            </button>
            <button type="button" disabled={loading} onClick={() => void load(true)} className="ho-hero-btn-ghost gap-1.5 whitespace-nowrap disabled:opacity-60">
              <IconRefresh className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Syncing…" : "Refresh"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="ho-fb-tile is-gold">
            <p className="ho-hero-tile-label">Average rating</p>
            <p className="ho-hero-tile-val">{stats.total > 0 ? `${stats.avg.toFixed(1)} ★` : "—"}</p>
            <p className="ho-hero-tile-sub">{stats.label}</p>
          </div>
          <button type="button" onClick={() => { setFilter("all"); setStarFilter(null); }} className="ho-fb-tile">
            <p className="ho-hero-tile-label">Total reviews</p>
            <p className="ho-hero-tile-val">{stats.total}</p>
            <p className="ho-hero-tile-sub">{stats.commented} with comment</p>
          </button>
          <button type="button" onClick={() => { setFilter("positive"); setStarFilter(null); }} className="ho-fb-tile is-ok">
            <p className="ho-hero-tile-label">Positive (4–5★)</p>
            <p className="ho-hero-tile-val">{stats.positive}</p>
            <p className="ho-hero-tile-sub">{stats.total > 0 ? `${Math.round((stats.positive / stats.total) * 100)}% satisfied` : "Happy stays"}</p>
          </button>
          <button type="button" onClick={() => { setFilter("low"); setStarFilter(null); }} className="ho-fb-tile is-low">
            <p className="ho-hero-tile-label">Needs care (1–3★)</p>
            <p className="ho-hero-tile-val">{stats.low}</p>
            <p className="ho-hero-tile-sub">Follow up quickly</p>
          </button>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.15fr_1.85fr]">
        <div className="rounded-[22px] border border-[#e4e9f5] bg-white p-5 shadow-[0_10px_28px_rgba(15,18,36,0.045)]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#13162b]">Rating breakdown</h3>
            {starFilter !== null ? (
              <button type="button" onClick={() => setStarFilter(null)} className="text-[11px] font-bold text-[#6d5efc]">
                Clear {starFilter}★
              </button>
            ) : (
              <span className="text-[11px] text-[#8b93a7]">Click star to filter</span>
            )}
          </div>
          <div className="space-y-2">
            {stats.dist.map((item) => {
              const active = starFilter === item.star;
              return (
                <button
                  key={item.star} type="button" onClick={() => setStarFilter(active ? null : item.star)}
                  className={`flex w-full items-center gap-3 rounded-xl px-2 py-1 text-xs transition ${active ? "bg-amber-50 ring-1 ring-amber-300" : "hover:bg-[#f8fafc]"}`}
                >
                  <span className="w-8 shrink-0 text-left font-bold text-[#334155]">{item.star}★</span>
                  <progress className="ho-fb-bar flex-1" max={100} value={item.pct} />
                  <span className="w-14 shrink-0 text-right font-semibold tabular-nums text-[#64748b]">{item.count} ({item.pct}%)</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-[22px] border border-[#e4e9f5] bg-white p-5 shadow-[0_10px_28px_rgba(15,18,36,0.045)]">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {([["all", "All", stats.total], ["positive", "Positive", stats.positive], ["low", "Needs care", stats.low], ["commented", "Commented", stats.commented]] as const).map(([id, lbl, cnt]) => {
              const active = filter === id;
              return (
                <button
                  key={id} type="button" role="tab" aria-selected={active} onClick={() => setFilter(id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${active ? "bg-[#13162b] text-white shadow-sm" : "border border-[#e7ebf4] bg-[#f8fafc] text-[#475569] hover:bg-[#eef2f7]"}`}
                >
                  <span>{lbl}</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none ${active ? "bg-white/20 text-white" : "bg-white text-[#64748b]"}`}>{cnt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-[200px] flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]"><IconSearch className="h-3.5 w-3.5" /></span>
              <input
                type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search room or guest comment…"
                className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] pl-8 pr-3 text-xs font-medium text-[#13162b] outline-none placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white"
              />
            </label>
            <select value={sort} aria-label="Sort feedback" onChange={(e) => setSort(e.target.value as FbSort)} className="h-9 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155]">
              <option value="newest">Newest first</option>
              <option value="high">Highest rated</option>
              <option value="low">Lowest rated</option>
            </select>
            {hasFilters ? (
              <button type="button" onClick={() => { setQuery(""); setFilter("all"); setStarFilter(null); setSort("newest"); }} className="h-9 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-bold text-[#64748b] hover:text-[#13162b]">
                Reset
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      {filtered.length === 0 ? (
        <HoEmpty title={rows.length === 0 ? "No guest feedback yet" : "No reviews match these filters"} detail={rows.length === 0 ? "Ratings submitted from room QR pages appear here automatically." : "Try clearing your search or star filter."} />
      ) : (
        <section className="space-y-3">
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {pager.paged.map((row) => {
              const cardCls = row.rating >= 4 ? "" : row.rating === 3 ? "is-mid" : "is-low";
              const pillTone = row.rating >= 4 ? "ok" : row.rating === 3 ? "warn" : "bad";
              const pillText = row.rating >= 4 ? "Positive" : row.rating === 3 ? "Neutral" : "Needs care";
              return (
                <li key={row.id} className={`ho-fb-card ${cardCls} flex flex-col justify-between gap-3`}>
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="ho-fb-room-badge" aria-hidden>{roomCode(row.roomLabel)}</span>
                        <div>
                          <p className="text-sm font-bold text-[#13162b]">{row.roomLabel}</p>
                          <p className="text-[11px] font-medium text-[#8b93a7]">{formatWhen(row.createdAt)}</p>
                        </div>
                      </div>
                      <HoPill tone={pillTone}>{pillText}</HoPill>
                    </div>
                    <div className="flex items-center gap-2">
                      <StarRow rating={row.rating} />
                      <span className="text-xs font-bold tabular-nums text-[#334155]">{row.rating.toFixed(1)} / 5</span>
                    </div>
                    <p className="rounded-xl border border-[#eef1f8] bg-[#f9faff] px-3 py-2.5 text-sm leading-relaxed text-[#334155]">
                      {row.comment ? `“${row.comment}”` : <span className="italic text-[#94a3b8]">No written comment provided.</span>}
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <button type="button" onClick={() => void handleCopy(row)} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]">
                      {copiedId === row.id ? <IconCheck className="h-3.5 w-3.5 text-emerald-600" /> : <IconCopy className="h-3.5 w-3.5" />}
                      {copiedId === row.id ? "Copied" : "Copy review"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <HoPagination
            page={pager.page} pageSize={pager.pageSize} total={pager.total} totalPages={pager.totalPages}
            pageSizeOptions={[8, 16, 32]} onPage={pager.setPage} onPageSize={pager.setPageSize} itemLabel="reviews"
          />
        </section>
      )}

      {toast ? (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[60] rounded-full bg-[#13162b] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_14px_32px_rgba(15,23,42,0.3)]">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
