"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { hotelOwnerHref } from "@/lib/paths";
import { startClientPoll } from "@/lib/client-poll";
import { useHotelNotify } from "@/lib/hotel-notify";
import { HotelSoundButton } from "@/components/hotel/HotelSoundButton";

export type HouseFilter = "work" | "all" | "dirty" | "cleaning" | "ready" | "requests";

const MENU: { id: HouseFilter; label: string; hint: string }[] = [
  { id: "work", label: "Needs work", hint: "Dirty or cleaning rooms" },
  { id: "all", label: "All rooms", hint: "Every room on this property" },
  { id: "dirty", label: "Dirty", hint: "Rooms waiting to be cleaned" },
  { id: "cleaning", label: "Cleaning", hint: "Rooms being cleaned now" },
  { id: "ready", label: "Ready", hint: "Rooms ready for the next guest" },
  { id: "requests", label: "Requests", hint: "Towel, water, and room help" },
];

const TITLES: Record<HouseFilter, { title: string; detail: string }> = {
  work: { title: "Housekeeping", detail: "Rooms that still need cleaning before the next guest." },
  all: { title: "All rooms", detail: "Cleaning status for every room on this property." },
  dirty: { title: "Dirty rooms", detail: "Rooms waiting for housekeeping to start." },
  cleaning: { title: "Cleaning", detail: "Rooms currently being cleaned." },
  ready: { title: "Ready rooms", detail: "Rooms cleared for the next check-in." },
  requests: { title: "Room requests", detail: "Open towel, water, and housekeeping requests." },
};

function todayLabel() {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

export function HousekeepingChrome({
  slug,
  hotelName,
  staffName,
  owner,
  filter,
  counts,
  error,
  notice,
  requests,
  onFilter,
  onLogout,
  children,
}: {
  slug: string;
  hotelName: string;
  staffName: string;
  owner: boolean;
  filter: HouseFilter;
  counts: { work: number; all: number; dirty: number; cleaning: number; ready: number };
  error: string;
  notice: string;
  requests: ReactNode;
  onFilter: (next: HouseFilter) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const initial = (hotelName || "H").slice(0, 1).toUpperCase();
  const copy = TITLES[filter];
  const [requestOpen, setRequestOpen] = useState(0);
  const [requestIds, setRequestIds] = useState<string[]>([]);
  const [requestsReady, setRequestsReady] = useState(false);
  useHotelNotify(
    requestIds.map((id) => `req:${id}`),
    requestsReady,
  );

  const loadRequests = useCallback(async () => {
    const res = await fetch(`/api/hotel/room-requests?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      requests?: { id?: string; status?: string }[];
    } | null;
    if (!res.ok || !data?.ok) return;
    const open = (data.requests || []).filter((row) => row.status === "open");
    setRequestOpen(open.length);
    setRequestIds(open.map((row) => row.id || "").filter(Boolean));
    setRequestsReady(true);
  }, [slug]);

  useEffect(() => startClientPoll(loadRequests, 8000), [loadRequests]);

  const countFor = (id: HouseFilter) => {
    if (id === "requests") return requestOpen;
    return counts[id];
  };

  return (
    <div className="hotel-housekeeping hk-shell">
      <aside className="hk-nav" aria-label="Housekeeping menu">
        <div className="hk-brand">
          <div className="hk-mark">{initial}</div>
          <div>
            <strong>{hotelName || "Hotel"}</strong>
            <span>Housekeeping</span>
          </div>
        </div>
        <nav className="hk-nav-list">
          {MENU.map((entry) => {
            const active = filter === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onFilter(entry.id)}
                className={`hk-nav-item${active ? " is-on" : ""}`}
              >
                <span>
                  <b>{entry.label}</b>
                  <small>{entry.hint}</small>
                </span>
                <em>{countFor(entry.id)}</em>
              </button>
            );
          })}
          {owner ? (
            <Link href={hotelOwnerHref(slug)} className="hk-nav-item">
              <span>
                <b>Hotel admin</b>
                <small>Rooms, rates, staff, and reports</small>
              </span>
            </Link>
          ) : null}
        </nav>
        <div className="hk-nav-user">
          <p>{staffName}</p>
          <button type="button" onClick={onLogout}>
            Logout
          </button>
        </div>
      </aside>

      <div className="hk-body">
        <header className="hk-top">
          <div className="hk-top-copy">
            <div className="hk-brand hk-brand-mobile">
              <div className="hk-mark">{initial}</div>
              <div>
                <strong>{hotelName || "Hotel"}</strong>
                <span>Housekeeping</span>
              </div>
            </div>
            <p className="hk-eyebrow">Housekeeping · {todayLabel()}</p>
            <h1>{copy.title}</h1>
            <p className="hk-lead">{copy.detail}</p>
          </div>
          <div className="hk-top-actions">
            <HotelSoundButton className="hk-btn-ghost" />
            <button type="button" onClick={onLogout} className="hk-btn-ghost">
              Logout
            </button>
          </div>
        </header>

        <main className="hk-main">
          <div className="hk-stats" aria-label="Housekeeping snapshot">
            <button type="button" className="hk-stat" onClick={() => onFilter("dirty")}>
              <small>Dirty</small>
              <b>{counts.dirty}</b>
              <em>Waiting to be cleaned</em>
            </button>
            <button type="button" className="hk-stat" onClick={() => onFilter("cleaning")}>
              <small>Cleaning</small>
              <b>{counts.cleaning}</b>
              <em>In progress now</em>
            </button>
            <button type="button" className="hk-stat" onClick={() => onFilter("ready")}>
              <small>Ready</small>
              <b>{counts.ready}</b>
              <em>Cleared for check-in</em>
            </button>
            <button type="button" className="hk-stat" onClick={() => onFilter("requests")}>
              <small>Open requests</small>
              <b>{requestOpen}</b>
              <em>{requestOpen === 0 ? "0 open" : `${requestOpen} open`}</em>
            </button>
          </div>
          {error ? <p className="hk-notice hk-notice-error">{error}</p> : null}
          {notice ? <p className="hk-notice hk-notice-ok">{notice}</p> : null}
          <div className={`hk-grid${filter === "requests" ? " is-single" : ""}`}>
            <div>{filter === "requests" ? requests : children}</div>
            {filter === "requests" ? null : requests}
          </div>
        </main>
      </div>
    </div>
  );
}

export function HousekeepingGate({
  title,
  detail,
  href,
  action,
}: {
  title: string;
  detail: string;
  href: string;
  action: string;
}) {
  return (
    <div className="hotel-housekeeping hk-gate">
      <div className="hk-gate-card">
        <h1>{title}</h1>
        <p>{detail}</p>
        <Link href={href} className="hk-btn">
          {action}
        </Link>
      </div>
    </div>
  );
}
