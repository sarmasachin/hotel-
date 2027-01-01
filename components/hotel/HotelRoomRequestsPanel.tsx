"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";
import { playOrderChime, unlockOrderChime } from "@/lib/order-chime";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import { HoEmpty, HoNotice, HoPill } from "@/components/hotel/HotelOwnerUi";
import { IconSearch } from "@/components/hotel/HotelOwnerBillsIcons";
import { IconCheck, IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";

type RequestRow = {
  id: string;
  roomLabel: string;
  label: string;
  note?: string;
  status: "open" | "done";
  createdAt: number;
};

type ReqStatusFilter = "all" | "open" | "done";

function formatWhen(at: number) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(at));
}

function isSameDayIst(at: number, now: number) {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
  return fmt.format(new Date(at)) === fmt.format(new Date(now));
}

function roomCode(label: string) {
  const m = (label || "").match(/\d+[A-Za-z]?/);
  return m ? m[0] : (label || "RM").slice(0, 3).toUpperCase();
}

function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}

function ageBadge(row: RequestRow, now: number) {
  if (row.status === "done") return null;
  const mins = Math.max(0, Math.floor((now - row.createdAt) / 60000));
  if (mins >= 15) return { label: `${mins}m · Delayed`, late: true, cls: "border-red-200 bg-red-50 text-red-700" };
  if (mins >= 7) return { label: `${mins}m ago`, late: false, cls: "border-amber-200 bg-amber-50 text-amber-800" };
  return { label: mins === 0 ? "Just now" : `${mins}m ago`, late: false, cls: "border-emerald-200 bg-emerald-50 text-emerald-700" };
}

export function HotelRoomRequestsPanel({ slug, tone }: { slug: string; tone: "owner" | "desk" | "house" }) {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<ReqStatusFilter>("all");
  const [sort, setSort] = useState<"oldest" | "newest">("oldest");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async (showSpin = false) => {
    if (showSpin) setLoading(true);
    try {
      const res = await fetch(`/api/hotel/room-requests?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ requests?: RequestRow[] }>(res);
      if (!res.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't load room requests."));
        return;
      }
      setRows(data.requests || []);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      if (showSpin) setLoading(false);
    }
  }, [slug]);

  useEffect(() => startClientPoll(() => {
    setNow(Date.now());
    return load(false);
  }, 8000), [load]);

  async function markDone(id: string) {
    if (busyId) return;
    setBusyId(id);
    try {
      const response = await fetch("/api/hotel/room-requests", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, id }),
      });
      const data = await safeReadJson<{ requests?: RequestRow[] }>(response);
      if (!response.ok || !data?.ok) setError(friendlyAppError(data?.error, undefined, "Couldn't update request."));
      else setRows(data.requests || []);
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  const testChime = () => {
    unlockOrderChime();
    playOrderChime();
    window.setTimeout(() => playOrderChime(), 240);
  };

  const openCount = useMemo(() => rows.filter((r) => r.status === "open").length, [rows]);
  const doneToday = useMemo(() => rows.filter((r) => r.status === "done" && isSameDayIst(r.createdAt, now)).length, [rows, now]);
  const delayedCount = useMemo(() => rows.filter((r) => r.status === "open" && Math.floor((now - r.createdAt) / 60000) >= 15).length, [rows, now]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return [r.roomLabel, r.label, r.note || ""].join(" ").toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => {
      if (a.status !== b.status && statusFilter === "all") return a.status === "open" ? -1 : 1;
      return sort === "newest" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt;
    });
  }, [rows, statusFilter, query, sort]);

  const pager = usePagination(tone === "owner" ? filtered : rows, 10, `${slug}:${tone}:${statusFilter}:${query}:${sort}`);

  if (tone !== "owner") {
    const shell = tone === "house" ? "hk-requests" : "mt-6 rounded-3xl border border-neutral-200 bg-white px-5 py-5";
    return (
      <section className={shell}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className={tone === "desk" ? "text-lg font-semibold text-neutral-900" : "text-lg font-semibold"}>Room requests</h2>
            <p className={tone === "desk" ? "mt-1 text-sm text-neutral-600" : "mt-1 text-sm text-[#8b93a7]"}>
              Housekeeping and extra service requests from guest rooms.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={testChime} className="rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold">
              Test sound
            </button>
            <p className={tone === "desk" ? "text-xs font-semibold text-neutral-500" : "text-xs font-semibold text-[#8b93a7]"}>
              {openCount} open
            </p>
          </div>
        </div>
        {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
        {rows.length === 0 ? (
          <p className={tone === "desk" ? "mt-4 text-sm text-neutral-600" : "mt-4 text-sm text-[#8b93a7]"}>No room requests yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {pager.paged.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eceef5] px-3 py-3">
                <div>
                  <p className="text-sm font-semibold">{row.roomLabel} · {row.label}</p>
                  {row.note ? <p className="mt-1 text-xs text-[#5d6578]">Note: {row.note}</p> : null}
                  <p className="text-xs text-[#8b93a7]">{formatWhen(row.createdAt)} · {row.status === "open" ? "Open" : "Done"}</p>
                </div>
                {row.status === "open" ? (
                  <button
                    type="button" disabled={busyId === row.id} onClick={() => void markDone(row.id)}
                    className={tone === "house" ? "hk-btn-ghost" : "rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold"}
                  >
                    Mark done
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {rows.length > 0 ? (
          <HoPagination
            page={pager.page} pageSize={pager.pageSize} total={pager.total} totalPages={pager.totalPages}
            pageSizeOptions={[10, 20, 50]} onPage={pager.setPage} onPageSize={pager.setPageSize}
            itemLabel="requests" tone="desk"
          />
        ) : null}
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className="ho-hero ho-req-hero space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="ho-hero-eyebrow"><span className="ho-hero-dot" />Concierge &amp; Housekeeping</span>
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-rose-200">
                Auto-sync 8s
              </span>
            </div>
            <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Guest room requests
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Towels, water, extra pillows, laundry, and housekeeping alerts sent straight from in-room QR codes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <button type="button" onClick={testChime} className="ho-hero-btn whitespace-nowrap">
              Test alert sound
            </button>
            <button type="button" disabled={loading} onClick={() => void load(true)} className="ho-hero-btn-ghost gap-2 whitespace-nowrap disabled:opacity-60">
              <IconRefresh className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Syncing…" : "Refresh"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <button type="button" onClick={() => setStatusFilter("open")} className="ho-req-tile is-open">
            <p className="ho-hero-tile-label">Open now</p>
            <p className="ho-hero-tile-val flex items-center gap-2">
              {openCount}
              {openCount > 0 ? <span className="h-2 w-2 rounded-full bg-rose-400 shadow-[0_0_0_4px_rgba(251,113,133,0.25)]" /> : null}
            </p>
            <p className="ho-hero-tile-sub">Awaiting staff</p>
          </button>
          <button type="button" onClick={() => setStatusFilter("open")} className="ho-req-tile is-late">
            <p className="ho-hero-tile-label">Delayed (&gt;15m)</p>
            <p className="ho-hero-tile-val">{delayedCount}</p>
            <p className="ho-hero-tile-sub">Priority follow-up</p>
          </button>
          <button type="button" onClick={() => setStatusFilter("done")} className="ho-req-tile is-done">
            <p className="ho-hero-tile-label">Done today</p>
            <p className="ho-hero-tile-val">{doneToday}</p>
            <p className="ho-hero-tile-sub">Resolved (IST)</p>
          </button>
          <button type="button" onClick={() => setStatusFilter("all")} className="ho-req-tile">
            <p className="ho-hero-tile-label">Total logged</p>
            <p className="ho-hero-tile-val">{rows.length}</p>
            <p className="ho-hero-tile-sub">All guest requests</p>
          </button>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[#e4e9f5] bg-white p-3.5 shadow-[0_10px_28px_rgba(15,18,36,0.045)]">
        <div className="inline-flex items-center gap-0.5 rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-1" role="tablist">
          {([["all", "All", rows.length], ["open", "Open", openCount], ["done", "Completed", rows.length - openCount]] as const).map(([id, lbl, cnt]) => {
            const active = statusFilter === id;
            return (
              <button
                key={id} type="button" role="tab" aria-selected={active} onClick={() => setStatusFilter(id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${active ? "bg-[#13162b] text-white shadow-sm" : "text-[#525c73] hover:bg-white/70"}`}
              >
                <span>{lbl}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none ${active ? "bg-white/20 text-white" : "bg-white text-[#64748b]"}`}>{cnt}</span>
              </button>
            );
          })}
        </div>

        <div className="flex min-w-[240px] flex-1 flex-wrap items-center justify-end gap-2">
          <label className="relative min-w-[200px] flex-1 max-w-sm">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]"><IconSearch className="h-3.5 w-3.5" /></span>
            <input
              type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search room, request, or note…"
              className="h-9 w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] pl-8 pr-3 text-xs font-medium text-[#13162b] outline-none placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white"
            />
          </label>
          <select value={sort} aria-label="Sort requests" onChange={(e) => setSort(e.target.value as "oldest" | "newest")} className="h-9 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155]">
            <option value="oldest">Oldest first</option>
            <option value="newest">Newest first</option>
          </select>
        </div>
      </section>

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      {filtered.length === 0 ? (
        <HoEmpty title={rows.length === 0 ? "All clear — no room requests yet" : "No requests match these filters"} detail={rows.length === 0 ? "Requests sent from guest room QRs appear here live." : "Try clearing your search or status filter."} />
      ) : (
        <ul className="space-y-3">
          {pager.paged.map((row) => {
            const badge = ageBadge(row, now);
            const cardCls = row.status === "done" ? "is-done" : badge?.late ? "is-late" : "";
            return (
              <li key={row.id} className={`ho-req-card ${cardCls} flex flex-wrap items-center justify-between gap-3`}>
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="ho-req-room-badge" aria-hidden>{roomCode(row.roomLabel)}</span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#13162b]">{row.roomLabel} · {row.label}</p>
                      <HoPill tone={row.status === "done" ? "ok" : badge?.late ? "bad" : "warn"}>
                        {row.status === "done" ? "Completed" : "Open"}
                      </HoPill>
                      {badge ? (
                        <span className={`rounded-full border px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${badge.cls}`}>
                          {badge.label}
                        </span>
                      ) : null}
                    </div>
                    {row.note ? (
                      <p className="inline-flex rounded-lg border border-[#e7ebf4] bg-[#f8fafc] px-2.5 py-1 text-xs font-medium text-[#334155]">
                        Note: {row.note}
                      </p>
                    ) : null}
                    <p className="text-[11px] font-medium text-[#8b93a7]">{formatWhen(row.createdAt)}</p>
                  </div>
                </div>

                {row.status === "open" ? (
                  <button
                    type="button" disabled={busyId === row.id} onClick={() => void markDone(row.id)}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#10b981] to-[#059669] px-4 text-xs font-bold text-white shadow-[0_6px_14px_rgba(16,185,129,0.25)] transition hover:opacity-95 disabled:opacity-50"
                  >
                    <IconCheck className="h-3.5 w-3.5" />
                    {busyId === row.id ? "Updating…" : "Mark done"}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                    <IconCheck className="h-3.5 w-3.5" />
                    Done
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > 0 ? (
        <HoPagination
          page={pager.page} pageSize={pager.pageSize} total={pager.total} totalPages={pager.totalPages}
          pageSizeOptions={[10, 20, 50]} onPage={pager.setPage} onPageSize={pager.setPageSize}
          itemLabel="requests" tone="owner"
        />
      ) : null}
    </div>
  );
}
