"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { HotelOwnerAlert } from "@/components/hotel/HotelOwnerAlertsPanel";
import type { HotelOwnerTab } from "@/components/hotel/HotelOwnerShell";

const STORAGE_PREFIX = "rqm_ho_read_alerts_";

function readKey(slug: string) {
  return `${STORAGE_PREFIX}${slug.trim().toLowerCase() || "default"}`;
}

function alertSignature(alert: HotelOwnerAlert) {
  return `${alert.id}:${alert.text}`;
}

function readStored(slug: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(readKey(slug));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeStored(slug: string, list: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(readKey(slug), JSON.stringify(list.slice(-60)));
  } catch {
    // ignore storage quota errors
  }
}

function alertTone(tab: HotelOwnerAlert["tab"]) {
  if (tab === "orders") return { bg: "bg-amber-50", text: "text-amber-600", label: "Orders" };
  if (tab === "requests") return { bg: "bg-indigo-50", text: "text-indigo-600", label: "Requests" };
  if (tab === "bills") return { bg: "bg-rose-50", text: "text-rose-600", label: "Bills" };
  if (tab === "sheet") return { bg: "bg-violet-50", text: "text-violet-600", label: "Booking" };
  return { bg: "bg-emerald-50", text: "text-emerald-600", label: "Stays" };
}

function AlertGlyph({ tab }: { tab: HotelOwnerAlert["tab"] }) {
  if (tab === "orders") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M8 4h8l1.2 3H6.8L8 4ZM6 7h12v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7Z" />
      </svg>
    );
  }
  if (tab === "requests") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
    );
  }
  if (tab === "bills") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 3h12v18H6V3ZM9 8h6M9 12h6M9 16h4" />
      </svg>
    );
  }
  if (tab === "sheet") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 5h16v14H4V5ZM4 10h16M10 5v14" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 18V7M3 12h18v6M3 18h18M7 12V9.5A1.5 1.5 0 0 1 8.5 8H12" />
    </svg>
  );
}

export function HotelOwnerNotificationsMenu({
  slug,
  alerts,
  onGo,
  onRefresh,
}: {
  slug: string;
  alerts: HotelOwnerAlert[];
  onGo: (tab: HotelOwnerTab) => void;
  onRefresh?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [readSigs, setReadSigs] = useState<string[]>([]);
  const [showRead, setShowRead] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setReadSigs(readStored(slug)), 0);
    return () => window.clearTimeout(t);
  }, [slug]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const readSet = useMemo(() => new Set(readSigs), [readSigs]);
  const unreadAlerts = useMemo(
    () => alerts.filter((a) => !readSet.has(alertSignature(a))),
    [alerts, readSet],
  );
  const visibleAlerts = showRead ? alerts : unreadAlerts;
  const unreadCount = unreadAlerts.length;

  function markAllRead() {
    const next = [...new Set([...readSigs, ...alerts.map(alertSignature)])];
    setReadSigs(next);
    writeStored(slug, next);
  }

  function markOneRead(alert: HotelOwnerAlert) {
    const sig = alertSignature(alert);
    if (readSet.has(sig)) return;
    const next = [...readSigs, sig];
    setReadSigs(next);
    writeStored(slug, next);
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            if (!prev) {
              setShowRead(unreadCount === 0 && alerts.length > 0);
              onRefresh?.();
            }
            return !prev;
          });
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Notifications (${unreadCount} unread)`}
        title="Notifications"
        className={`ho-icon-btn ${unreadCount > 0 ? "has-alerts" : ""} ${open ? "is-on" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 ? (
          <span className="ho-bell-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Notifications"
          className="fixed inset-x-3 bottom-4 z-50 overflow-hidden rounded-2xl border border-[#e8ecf4] bg-white shadow-[0_22px_54px_rgba(19,22,43,0.24)] sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#eef1f7] bg-gradient-to-r from-[#13162b] to-[#282055] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold tracking-tight">Notifications</p>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-[#ef4444] px-2 py-0.5 text-[10px] font-bold">
                  {unreadCount} new
                </span>
              ) : null}
            </div>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={markAllRead}
                className="text-[11px] font-semibold text-[#ddd6fe] transition hover:text-white"
              >
                Mark all read
              </button>
            ) : null}
          </div>

          <div className="max-h-[340px] overflow-y-auto p-2">
            {visibleAlerts.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </div>
                <p className="mt-3 text-sm font-bold text-[#13162b]">You&apos;re all caught up!</p>
                <p className="mt-1 text-xs text-[#64748b]">
                  {alerts.length > 0
                    ? "All active alerts have been marked as read."
                    : "No open orders, requests, arrivals, or pending bills right now."}
                </p>
                {alerts.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowRead(true)}
                    className="mt-3 text-xs font-semibold text-[#6d5efc] hover:underline"
                  >
                    View {alerts.length} active alert(s)
                  </button>
                ) : null}
              </div>
            ) : (
              <ul className="space-y-1">
                {visibleAlerts.map((alert) => {
                  const tone = alertTone(alert.tab);
                  const isUnread = !readSet.has(alertSignature(alert));
                  return (
                    <li key={alert.id}>
                      <button
                        type="button"
                        onClick={() => {
                          markOneRead(alert);
                          setOpen(false);
                          onGo(alert.tab);
                        }}
                        className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                          isUnread ? "bg-[#f8f7ff] hover:bg-[#f1eeff]" : "hover:bg-[#f8fafc]"
                        }`}
                      >
                        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tone.bg} ${tone.text}`}>
                          <AlertGlyph tab={alert.tab} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className={`text-[10px] font-bold uppercase tracking-wider ${tone.text}`}>
                              {tone.label}
                            </span>
                            {isUnread ? <span className="h-1.5 w-1.5 rounded-full bg-[#6d5efc]" /> : null}
                          </span>
                          <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-[#13162b]">
                            {alert.text}
                          </span>
                        </span>
                        <span className="mt-1 shrink-0 text-xs font-semibold text-[#6d5efc]">Open →</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[#eef1f7] bg-[#f8fafc] px-4 py-2.5 text-xs">
            <button
              type="button"
              onClick={() => setShowRead((v) => !v)}
              className="font-semibold text-[#475569] hover:text-[#13162b]"
            >
              {showRead ? `Show unread (${unreadCount})` : `Show all (${alerts.length})`}
            </button>
            <button
              type="button"
              onClick={() => onRefresh?.()}
              className="font-semibold text-[#6d5efc] hover:text-[#4f46e5]"
            >
              Refresh
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
