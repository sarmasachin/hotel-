"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { hotelOwnerHref, roomServiceHref } from "@/lib/paths";
import { startClientPoll } from "@/lib/client-poll";
import { useHotelNotify } from "@/lib/hotel-notify";
import { HotelSoundButton } from "@/components/hotel/HotelSoundButton";
import { FrontDeskStats } from "@/components/hotel/FrontDeskStats";
import type { Filter, StaffUser } from "@/components/hotel/FrontDeskBoardParts";
import type { FrontDeskStatsData } from "@/lib/front-desk-stats-types";

const MENU: { id: Filter; label: string; hint: string }[] = [
  { id: "today", label: "Today", hint: "Arrivals and departures" },
  { id: "all", label: "All rooms", hint: "Every room on this property" },
  { id: "active", label: "In house", hint: "Guests currently staying" },
  { id: "ended", label: "Vacant", hint: "Rooms ready for the next guest" },
  { id: "hk", label: "Housekeeping", hint: "Dirty or cleaning rooms" },
  { id: "requests", label: "Requests", hint: "Towel, water, and room help" },
];

const TITLES: Record<Filter, { title: string; detail: string }> = {
  today: { title: "Today", detail: "Arrivals, departures, and booking check-in." },
  all: { title: "Front desk", detail: "Check guests in, manage stays, and settle bills." },
  active: { title: "In house", detail: "Occupied rooms, guest parties, and stay bills." },
  ended: { title: "Vacant rooms", detail: "Check in the next guest when housekeeping is Ready." },
  hk: { title: "Housekeeping", detail: "Rooms that still need cleaning before check-in." },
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

export function FrontDeskChrome({
  slug,
  hotelName,
  staff,
  filter,
  counts,
  query,
  error,
  notice,
  requests,
  stats,
  arrivals,
  departures,
  arrivalRooms,
  departureRooms,
  arrivalKeys,
  onFilter,
  onQuery,
  onLogout,
  children,
}: {
  slug: string;
  hotelName: string;
  staff: StaffUser;
  filter: Filter;
  counts: { all: number; active: number; ended: number; hk: number; today: number; requests: number };
  query: string;
  error: string;
  notice: string;
  requests: ReactNode;
  stats: FrontDeskStatsData | null;
  arrivals: number;
  departures: number;
  arrivalRooms: string[];
  departureRooms: string[];
  arrivalKeys: string[];
  onFilter: (next: Filter) => void;
  onQuery: (next: string) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const initial = (hotelName || "H").slice(0, 1).toUpperCase();
  const copy = TITLES[filter];
  const [requestOpen, setRequestOpen] = useState(counts.requests);
  const [requestLines, setRequestLines] = useState<string[]>([]);
  const [requestIds, setRequestIds] = useState<string[]>([]);
  const [requestsReady, setRequestsReady] = useState(false);
  useHotelNotify(
    [...requestIds.map((id) => `req:${id}`), ...arrivalKeys.map((id) => `arr:${id}`)],
    requestsReady,
  );
  const countFor = (id: Filter) => {
    if (id === "today") return counts.today;
    if (id === "all") return counts.all;
    if (id === "active") return counts.active;
    if (id === "ended") return counts.ended;
    if (id === "hk") return counts.hk;
    if (id === "requests") return requestOpen;
    return null;
  };

  const loadRequests = useCallback(async () => {
    const res = await fetch(`/api/hotel/room-requests?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      requests?: { id?: string; status?: string; roomLabel?: string; label?: string }[];
    } | null;
    if (!res.ok || !data?.ok) return;
    const open = (data.requests || []).filter((row) => row.status === "open");
    setRequestOpen(open.length);
    setRequestLines(open.map((row) => `${row.roomLabel || "Room"} · ${row.label || "Request"}`));
    setRequestIds(open.map((row) => row.id || "").filter(Boolean));
    setRequestsReady(true);
  }, [slug]);

  useEffect(() => startClientPoll(loadRequests, 8000), [loadRequests]);

  const menu = (
    <>
      {MENU.map((entry) => {
        const active = filter === entry.id;
        const count = countFor(entry.id);
        return (
          <button
            key={entry.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onFilter(entry.id)}
            className={`fd-nav-item${active ? " is-on" : ""}`}
          >
            <span>
              <b>{entry.label}</b>
              <small>{entry.hint}</small>
            </span>
            {count !== null ? <em>{count}</em> : null}
          </button>
        );
      })}
      <Link href={roomServiceHref(slug)} className="fd-nav-item">
        <span>
          <b>Room service</b>
          <small>Kitchen tickets for guest rooms</small>
        </span>
      </Link>
      {staff.role === "owner" ? (
        <Link href={hotelOwnerHref(slug)} className="fd-nav-item">
          <span>
            <b>Hotel admin</b>
            <small>Rooms, rates, staff, and reports</small>
          </span>
        </Link>
      ) : null}
    </>
  );

  return (
    <div className="hotel-front-desk fd-shell">
      <aside className="fd-nav" aria-label="Front desk menu">
        <div className="fd-brand">
          <div className="fd-mark">{initial}</div>
          <div>
            <strong>{hotelName || "Hotel"}</strong>
            <span>Reception desk</span>
          </div>
        </div>
        <nav className="fd-nav-list">{menu}</nav>
        <div className="fd-nav-user">
          <p>{staff.name}</p>
          <button type="button" onClick={onLogout}>Logout</button>
        </div>
      </aside>

      <div className="fd-body">
        <header className="fd-top">
          <div className="fd-top-copy">
            <div className="fd-top-bar">
              <div className="fd-brand fd-brand-mobile">
                <div className="fd-mark">{initial}</div>
                <div>
                  <strong>{hotelName || "Hotel"}</strong>
                  <span>Reception desk</span>
                </div>
              </div>
              <HotelSoundButton className="fd-btn-ghost fd-btn-sm" />
              <button type="button" onClick={onLogout} className="fd-btn-ghost fd-btn-sm fd-logout-mobile">
                Logout
              </button>
            </div>
            <p className="fd-eyebrow">Reception · {todayLabel()}</p>
            <h1>{copy.title}</h1>
            <p className="fd-lead">{copy.detail}</p>
          </div>
          <div className="fd-top-actions">
            {filter !== "requests" && filter !== "today" ? (
              <label className="fd-search">
                Search room
                <input
                  value={query}
                  onChange={(event) => onQuery(event.target.value)}
                  placeholder="Room number or type"
                  autoComplete="off"
                />
              </label>
            ) : null}
            <Link href={roomServiceHref(slug)} className="fd-btn-ghost fd-btn-sm fd-jump">Room service</Link>
            {staff.role === "owner" ? (
              <Link href={hotelOwnerHref(slug)} className="fd-btn-ghost fd-btn-sm fd-jump">Hotel admin</Link>
            ) : null}
            <HotelSoundButton className="fd-btn-ghost fd-btn-sm fd-sound" />
            <button type="button" onClick={onLogout} className="fd-btn-ghost fd-btn-sm fd-logout">
              Logout
            </button>
          </div>
        </header>

        <main className="fd-main">
          {stats ? (
            <FrontDeskStats
              slug={slug}
              stats={stats}
              arrivals={arrivals}
              departures={departures}
              requestsOpen={requestOpen}
              arrivalRooms={arrivalRooms}
              departureRooms={departureRooms}
              requestLines={requestLines}
              onFilter={onFilter}
            />
          ) : null}
          {error ? <p className="fd-notice fd-notice-error">{error}</p> : null}
          {notice ? <p className="fd-notice fd-notice-ok">{notice}</p> : null}
          <div className={`fd-grid${filter === "requests" || filter === "today" || !requests ? " is-single" : ""}`}>
            <div>{children}</div>
            {requests}
          </div>
        </main>
      </div>
    </div>
  );
}
