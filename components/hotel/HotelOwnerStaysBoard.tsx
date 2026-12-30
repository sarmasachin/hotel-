"use client";

import { useMemo, useState } from "react";
import { HotelOwnerStayDetail } from "@/components/hotel/HotelOwnerStayDetail";
import type { DeskRoomCard } from "@/components/hotel/FrontDeskRoomCard";
import type { CheckInGuestPayload } from "@/components/hotel/FrontDeskCheckInForm";
import type { StayGuestKind } from "@/lib/demo-hotel";
import { type HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { HoEmpty, HoPageHead, HoPill, HousekeepingPill, stayTone } from "@/components/hotel/HotelOwnerUi";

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
  const [selectedToken, setSelectedToken] = useState("");

  const counts = useMemo(
    () => ({
      all: rooms.length,
      occupied: rooms.filter((room) => room.stayPhase === "active").length,
      vacant: rooms.filter((room) => room.stayPhase !== "active").length,
      housekeeping: rooms.filter((room) => (room.housekeeping || "ready") !== "ready").length,
    }),
    [rooms],
  );

  const visible = useMemo(() => {
    const list = rooms.filter((room) => {
      if (filter === "occupied") return room.stayPhase === "active";
      if (filter === "vacant") return room.stayPhase !== "active";
      if (filter === "housekeeping") return (room.housekeeping || "ready") !== "ready";
      return true;
    });
    return [...list].sort((a, b) => a.room.localeCompare(b.room, undefined, { numeric: true }));
  }, [filter, rooms]);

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
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Front office"
        title="Stays"
        detail="See every room in one list. Open Manage stay to check in, update guests, review the bill, or check out."
      >
        <div className="ho-toolbar" role="tablist" aria-label="Stay filters">
          {(
            [
              ["all", "All", counts.all],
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
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${
                filter === id ? "bg-[#7c5cfc] text-white" : "bg-[#f4f6fb] text-[#5d6578]"
              }`}
            >
              {label} {count}
            </button>
          ))}
        </div>
      </HoPageHead>

      {visible.length === 0 ? (
        <HoEmpty title="No rooms in this view" detail="Try another filter to see occupied, vacant, or housekeeping rooms." />
      ) : (
        <>
          <ul className="space-y-3 lg:hidden">
            {visible.map((room) => (
              <li key={room.roomToken} className="ho-card px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{room.roomLabel}</p>
                    <p className="mt-1 text-xs text-[#8b93a7]">{room.roomType || "Room"}</p>
                  </div>
                  <HoPill tone={stayTone(room.stayPhase === "active")}>{room.stayPhase === "active" ? "Occupied" : "Vacant"}</HoPill>
                </div>
                <p className="mt-2 text-sm text-[#5d6578]">
                  {room.stayPhase === "active" ? room.guestNameMasked : "No guest checked in"}
                </p>
                <div className="mt-2">
                  <HousekeepingPill status={room.housekeeping} />
                </div>
                <button type="button" onClick={() => setSelectedToken(room.roomToken)} className="ho-btn mt-3">
                  Manage stay
                </button>
              </li>
            ))}
          </ul>
          <section className="ho-card hidden overflow-x-auto p-5 lg:block">
            <table className="ho-table min-w-[860px]">
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Guest</th>
                  <th>Party</th>
                  <th>Check-in</th>
                  <th>Check-out</th>
                  <th>Housekeeping</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((room) => {
                  const guests = room.stayGuests || [];
                  const party = room.guestCounts?.total ?? guests.length;
                  const occupied = room.stayPhase === "active";
                  return (
                    <tr key={room.roomToken}>
                      <td>
                        <p className="font-semibold">{room.roomLabel}</p>
                        <p className="text-xs text-[#8b93a7]">{room.roomType || "Room"}</p>
                      </td>
                      <td>{occupied ? room.guestNameMasked : "—"}</td>
                      <td>{occupied ? `${party} ${party === 1 ? "guest" : "guests"}` : "—"}</td>
                      <td className="text-[#5d6578]">{occupied ? formatWhen(room.checkInAt) : "—"}</td>
                      <td className="text-[#5d6578]">{occupied ? formatWhen(room.checkOutAt) : "—"}</td>
                      <td>
                        <HousekeepingPill status={room.housekeeping} />
                      </td>
                      <td>
                        <HoPill tone={stayTone(occupied)}>{occupied ? "Occupied" : "Vacant"}</HoPill>
                      </td>
                      <td>
                        <button type="button" onClick={() => setSelectedToken(room.roomToken)} className="ho-btn ho-btn-sm">
                          Manage stay
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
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
