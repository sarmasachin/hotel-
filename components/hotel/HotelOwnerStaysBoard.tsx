"use client";

import { useMemo, useState } from "react";
import { HotelOwnerStayDetail } from "@/components/hotel/HotelOwnerStayDetail";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import type { DeskRoomCard } from "@/components/hotel/FrontDeskRoomCard";
import type { CheckInGuestPayload } from "@/components/hotel/FrontDeskCheckInForm";
import type { StayGuestKind } from "@/lib/demo-hotel";
import { type HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { HoEmpty, HoPill, HousekeepingPill, stayTone } from "@/components/hotel/HotelOwnerUi";

export type HotelOwnerStayRoom = DeskRoomCard & { room: string; stayId: string };

type Filter = "all" | "occupied" | "vacant" | "housekeeping";

type StayAction =
  | "extend_stay"
  | "revoke_unlocks"
  | "check_out"
  | "check_in"
  | "update_guest"
  | "add_stay_guest"
  | "update_stay_guest"
  | "delete_stay_guest"
  | "set_housekeeping";

type ActionPayload = CheckInGuestPayload & {
  stayGuestId?: string;
  stayGuestName?: string;
  stayGuestAge?: number;
  stayGuestKind?: StayGuestKind;
  housekeeping?: HousekeepingStatus;
};

export function HotelOwnerStaysBoard({
  slug,
  origin,
  rooms,
  busyToken,
  formFor,
  onOpenForm,
  onCancelForm,
  onAction,
}: {
  slug: string;
  origin: string;
  rooms: HotelOwnerStayRoom[];
  busyToken: string;
  formFor: { token: string; mode: "check_in" | "update_guest" } | null;
  onOpenForm: (token: string, mode: "check_in" | "update_guest") => void;
  onCancelForm: () => void;
  onAction: (room: HotelOwnerStayRoom, action: StayAction, payload?: ActionPayload) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selectedToken, setSelectedToken] = useState("");

  const counts = useMemo(
    () => ({
      all: rooms.length,
      occupied: rooms.filter((room) => room.stayPhase === "active").length,
      vacant: rooms.filter((room) => room.stayPhase !== "active").length,
      vacantReady: rooms.filter((room) => room.stayPhase !== "active" && (room.housekeeping || "ready") === "ready").length,
      housekeeping: rooms.filter((room) => (room.housekeeping || "ready") !== "ready").length,
    }),
    [rooms],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = rooms.filter((room) => {
      if (filter === "occupied" && room.stayPhase !== "active") return false;
      if (filter === "vacant" && room.stayPhase === "active") return false;
      if (filter === "housekeeping" && (room.housekeeping || "ready") === "ready") return false;
      if (!needle) return true;
      return `${room.roomLabel} ${room.roomType || ""} ${room.guestNameMasked || ""}`.toLowerCase().includes(needle);
    });
    return [...list].sort((a, b) => a.room.localeCompare(b.room, undefined, { numeric: true }));
  }, [filter, query, rooms]);

  const pager = usePagination(visible, 10, `${slug}:${filter}:${query}`);
  const selected = rooms.find((room) => room.roomToken === selectedToken) || null;

  if (selected) {
    return (
      <HotelOwnerStayDetail
        slug={slug}
        room={selected}
        href={origin ? `${origin}${selected.qrPath}` : selected.qrPath}
        busy={busyToken === selected.roomToken}
        formMode={formFor?.token === selected.roomToken ? formFor.mode : null}
        onBack={() => setSelectedToken("")}
        onOpenForm={(mode) => onOpenForm(selected.roomToken, mode)}
        onCancelForm={onCancelForm}
        onAction={(action, payload) => onAction(selected, action, payload)}
      />
    );
  }

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#13162b] via-[#1c2142] to-[#342370] p-6 text-white shadow-[0_18px_46px_rgba(19,22,43,0.16)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#ddd6fe]">
              Front office · Live stays
            </span>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight">Room stays &amp; bills</h2>
            <p className="mt-1.5 text-sm text-slate-200/90">
              Monitor live occupancy, housekeeping readiness, guest parties, and room-service bills from one sleek view.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-auto">
            {[
              ["Total", counts.all, "text-white"],
              ["Occupied", counts.occupied, "text-indigo-200"],
              ["Ready vacant", counts.vacantReady, "text-emerald-300"],
              ["Needs clean", counts.housekeeping, "text-amber-300"],
            ].map(([label, value, color]) => (
              <div key={String(label)} className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-300">{label}</p>
                <p className={`mt-1 text-xl font-bold tabular-nums ${color}`}>{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e8ecf4] bg-white p-3.5 shadow-[0_8px_24px_rgba(19,22,43,0.04)]">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Stay filters">
          {(
            [
              ["all", "All rooms", counts.all],
              ["occupied", "Occupied", counts.occupied],
              ["vacant", "Vacant", counts.vacant],
              ["housekeeping", "Housekeeping", counts.housekeeping],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              onClick={() => setFilter(id)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition ${
                filter === id
                  ? "bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] text-white shadow-[0_6px_14px_rgba(109,94,252,0.25)]"
                  : "bg-[#f4f6fb] text-[#475569] hover:bg-[#e9edf6]"
              }`}
            >
              <span>{label}</span>
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${filter === id ? "bg-white/20 text-white" : "bg-white text-[#64748b]"}`}>
                {count}
              </span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search room, type, or guest…"
          className="h-9 w-full rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3 text-xs font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white sm:w-56"
        />
      </section>

      {visible.length === 0 ? (
        <HoEmpty title="No rooms match this filter" detail="Try another filter or clear the search box." />
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {pager.paged.map((room) => {
              const occupied = room.stayPhase === "active";
              const party = room.guestCounts?.total ?? (room.stayGuests || []).length;
              return (
                <li
                  key={room.roomToken}
                  className="overflow-hidden rounded-2xl border border-[#e8ecf4] bg-white shadow-[0_6px_18px_rgba(19,22,43,0.04)]"
                >
                  <div className={`h-1 ${occupied ? "bg-gradient-to-r from-[#6d5efc] to-[#4f46e5]" : "bg-[#cbd5e1]"}`} />
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold text-[#13162b]">{room.roomLabel}</p>
                        <p className="text-xs font-medium text-[#64748b]">{room.roomType || "Guest room"}</p>
                      </div>
                      <HoPill tone={stayTone(occupied)}>{occupied ? "Occupied" : "Vacant"}</HoPill>
                    </div>
                    <p className="mt-2.5 text-sm font-medium text-[#334155]">
                      {occupied ? `${room.guestNameMasked} · ${party} ${party === 1 ? "guest" : "guests"}` : "No guest checked in"}
                    </p>
                    {occupied ? (
                      <p className="mt-1 text-xs tabular-nums text-[#64748b]">
                        Out: {formatWhen(room.checkOutAt)}
                      </p>
                    ) : null}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <HousekeepingPill status={room.housekeeping} />
                      <button
                        type="button"
                        onClick={() => setSelectedToken(room.roomToken)}
                        className="inline-flex h-9 items-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-xs font-semibold text-white shadow-[0_6px_14px_rgba(109,94,252,0.22)]"
                      >
                        Manage stay
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <section className="hidden overflow-hidden rounded-3xl border border-[#e8ecf4] bg-white shadow-[0_10px_30px_rgba(19,22,43,0.04)] lg:block">
            <div className="overflow-x-auto">
              <table className="ho-table min-w-[880px]">
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Guest</th>
                    <th>Party</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Housekeeping</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.paged.map((room) => {
                    const guests = room.stayGuests || [];
                    const party = room.guestCounts?.total ?? guests.length;
                    const occupied = room.stayPhase === "active";
                    return (
                      <tr key={room.roomToken} className="transition hover:bg-[#f9faff]">
                        <td>
                          <div className="flex items-center gap-2.5">
                            <span className={`h-2.5 w-2.5 rounded-full ${occupied ? "bg-[#6d5efc]" : "bg-[#cbd5e1]"}`} aria-hidden />
                            <div>
                              <p className="font-bold text-[#13162b]">{room.roomLabel}</p>
                              <p className="text-[11px] font-medium text-[#64748b]">{room.roomType || "Guest room"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="font-medium text-[#334155]">{occupied ? room.guestNameMasked : "—"}</td>
                        <td className="tabular-nums text-[#475569]">{occupied ? `${party} ${party === 1 ? "guest" : "guests"}` : "—"}</td>
                        <td className="whitespace-nowrap tabular-nums text-[#64748b]">{occupied ? formatWhen(room.checkInAt) : "—"}</td>
                        <td className="whitespace-nowrap tabular-nums text-[#64748b]">{occupied ? formatWhen(room.checkOutAt) : "—"}</td>
                        <td>
                          <HousekeepingPill status={room.housekeeping} />
                        </td>
                        <td>
                          <HoPill tone={stayTone(occupied)}>{occupied ? "Occupied" : "Vacant"}</HoPill>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedToken(room.roomToken)}
                            className="inline-flex h-8 items-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-3.5 text-xs font-semibold text-white shadow-[0_6px_14px_rgba(109,94,252,0.22)] transition hover:opacity-95"
                          >
                            Manage stay
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <HoPagination
            page={pager.page}
            pageSize={pager.pageSize}
            total={pager.total}
            totalPages={pager.totalPages}
            pageSizeOptions={[10, 20, 40]}
            onPage={pager.setPage}
            onPageSize={pager.setPageSize}
            itemLabel="rooms"
          />
        </>
      )}
    </div>
  );
}

function formatWhen(iso: string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(ms));
}
