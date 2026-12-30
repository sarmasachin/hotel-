"use client";

import Link from "next/link";
import { roomServiceHref } from "@/lib/paths";
import type { Filter } from "@/components/hotel/FrontDeskBoardParts";
import type { FrontDeskStatsData } from "@/lib/front-desk-stats-types";

const ICONS = {
  orders: ["M8 4h8l1.2 3H6.8L8 4Z", "M6 7h12v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7Z"],
  sales: ["M12 4v16", "M8.5 8.5c.8-1.2 2-1.8 3.5-1.8 2.2 0 3.5 1.2 3.5 2.8 0 3.4-7 1.8-7 5.2 0 1.6 1.4 2.8 3.6 2.8 1.6 0 2.9-.7 3.6-1.8"],
  rooms: ["M5 20V6.5A1.5 1.5 0 0 1 6.5 5H14v15", "M14 10h3.5A1.5 1.5 0 0 1 19 11.5V20", "M4 20h16"],
  folio: ["M4 8h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8Z", "M4 8V7a2 2 0 0 1 2-2h9", "M15 13h3"],
  arrivals: ["M12 4v10", "M8 10l4 4 4-4", "M5 19h14"],
  departures: ["M12 20V10", "M8 14l4-4 4 4", "M5 5h14"],
  requests: ["M6 5h12v14H6z", "M9 9h6", "M9 13h4"],
} as const;

function listDetail(lines: string[], empty: string) {
  if (!lines.length) return empty;
  const shown = lines.slice(0, 2);
  const extra = lines.length - shown.length;
  return extra > 0 ? `${shown.join(" · ")} · +${extra}` : shown.join(" · ");
}

function changeText(current: number, previous: number) {
  if (previous === 0 && current === 0) return "0% vs yesterday";
  if (previous === 0) return "New vs yesterday";
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? "↑" : "↓";
  return `${sign} ${Math.abs(pct).toFixed(1)}% vs yesterday`;
}

function StatIcon({ name }: { name: keyof typeof ICONS }) {
  return (
    <span className="fd-stat-icon" aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {ICONS[name].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </span>
  );
}

export function FrontDeskStats({
  slug,
  stats,
  arrivals,
  departures,
  requestsOpen,
  arrivalRooms,
  departureRooms,
  requestLines,
  onFilter,
}: {
  slug: string;
  stats: FrontDeskStatsData;
  arrivals: number;
  departures: number;
  requestsOpen: number;
  arrivalRooms: string[];
  departureRooms: string[];
  requestLines: string[];
  onFilter: (next: Filter) => void;
}) {
  const stays = stats.checkInsToday + stats.checkOutsToday;
  return (
    <div className="fd-stats" aria-label="Reception snapshot">
      <div className="fd-stats-top">
        <Link href={roomServiceHref(slug)} className="fd-stat">
          <span>
            <small>Room service orders</small>
            <b>{stats.ordersToday}</b>
            <em>{changeText(stats.ordersToday, stats.ordersYesterday)}</em>
          </span>
          <StatIcon name="orders" />
        </Link>
        <Link href={roomServiceHref(slug)} className="fd-stat">
          <span>
            <small>Room service sales</small>
            <b>{stats.salesTodayLabel}</b>
            <em>{changeText(stats.salesToday, stats.salesYesterday)}</em>
          </span>
          <StatIcon name="sales" />
        </Link>
        <button type="button" className="fd-stat" onClick={() => onFilter("active")}>
          <span>
            <small>Occupied rooms</small>
            <b>
              {stats.roomsOccupied} / {stats.roomsTotal}
            </b>
            <em>
              {stats.occupancyPercent}% occupied · {stats.roomsVacant} vacant
            </em>
          </span>
          <StatIcon name="rooms" />
        </button>
        <button type="button" className="fd-stat" onClick={() => onFilter("active")}>
          <span>
            <small>Open folio</small>
            <b>{stats.openFolioLabel}</b>
            <em>Settled today {stats.settledTodayLabel}</em>
          </span>
          <StatIcon name="folio" />
        </button>
      </div>
      <div className="fd-stats-mini">
        <button type="button" className="fd-stat fd-stat-mini" onClick={() => onFilter("today")}>
          <span>
            <small>Today stays</small>
            <b>{stays}</b>
            <em>
              {stats.checkInsToday} check-in · {stats.checkOutsToday} check-out
            </em>
          </span>
        </button>
        <button type="button" className="fd-stat fd-stat-mini" onClick={() => onFilter("hk")}>
          <span>
            <small>Housekeeping</small>
            <b>{stats.housekeepingPending}</b>
            <em>
              {stats.housekeepingDirty} dirty · {stats.housekeepingCleaning} cleaning · {stats.housekeepingReady} ready
            </em>
          </span>
        </button>
        <Link href={roomServiceHref(slug)} className="fd-stat fd-stat-mini">
          <span>
            <small>Open kitchen</small>
            <b>{stats.kitchenOpen}</b>
            <em>
              {stats.kitchenReceived} new · {stats.kitchenReady} ready
            </em>
          </span>
        </Link>
      </div>
      <div className="fd-stats-mini">
        <button type="button" className="fd-stat fd-stat-mini" onClick={() => onFilter("today")}>
          <span>
            <small>Today’s arrivals</small>
            <b>{arrivals}</b>
            <em>{listDetail(arrivalRooms, "No booking is due to arrive today")}</em>
          </span>
          <StatIcon name="arrivals" />
        </button>
        <button type="button" className="fd-stat fd-stat-mini" onClick={() => onFilter("today")}>
          <span>
            <small>Today’s departures</small>
            <b>{departures}</b>
            <em>{listDetail(departureRooms, "No occupied room is due to check out today")}</em>
          </span>
          <StatIcon name="departures" />
        </button>
        <button type="button" className="fd-stat fd-stat-mini" onClick={() => onFilter("requests")}>
          <span>
            <small>Room requests</small>
            <b>{requestsOpen}</b>
            <em>{listDetail(requestLines, "0 open")}</em>
          </span>
          <StatIcon name="requests" />
        </button>
      </div>
    </div>
  );
}
