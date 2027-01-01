"use client";

import { getStayPhase } from "@/lib/hotel-stay";
import { roomIsOutOfOrder } from "@/lib/hotel-room-fields";

export type PulseRoom = {
  roomToken: string;
  roomLabel: string;
  roomType?: string;
  roomStatus?: string;
  checkInAt?: string;
  checkOutAt?: string;
  housekeeping?: string;
};

function roomNumber(label: string) {
  const m = (label || "").match(/\d+[A-Za-z]?/);
  return m ? m[0] : (label || "RM").slice(0, 4);
}

function isActiveStay(room: PulseRoom) {
  return getStayPhase({ checkInAt: room.checkInAt || "", checkOutAt: room.checkOutAt || "" }) === "active";
}

function tileMeta(room: PulseRoom) {
  if (roomIsOutOfOrder(room)) return { cls: "is-ooo", label: "OOO", dot: "bg-red-500" };
  if (isActiveStay(room)) return { cls: "is-occupied", label: "In stay", dot: "bg-indigo-500" };
  const hk = (room.housekeeping || "ready").toLowerCase();
  if (hk === "dirty" || hk === "cleaning") return { cls: "is-dirty", label: hk === "dirty" ? "Dirty" : "Cleaning", dot: "bg-amber-500" };
  return { cls: "", label: "Ready", dot: "bg-emerald-500" };
}

export function HotelOwnerRoomPulse({
  rooms,
  onOpenRooms,
  onOpenStays,
}: {
  rooms: PulseRoom[];
  onOpenRooms?: () => void;
  onOpenStays: () => void;
}) {
  const sorted = [...rooms].sort((a, b) => a.roomLabel.localeCompare(b.roomLabel, undefined, { numeric: true }));

  return (
    <section className="ho-dash-card flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-[#13162b]">Live room pulse</h2>
            <p className="mt-0.5 text-xs text-[#8b93a7]">Instant floor status across every room.</p>
          </div>
          {onOpenRooms ? (
            <button type="button" onClick={onOpenRooms} className="text-xs font-bold text-[#6d5efc] hover:text-[#4f46e5]">
              Manage →
            </button>
          ) : null}
        </div>

        {sorted.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#8b93a7]">No rooms configured yet.</p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {sorted.slice(0, 12).map((room) => {
              const meta = tileMeta(room);
              const occupied = isActiveStay(room);
              return (
                <button
                  key={room.roomToken}
                  type="button"
                  onClick={occupied ? onOpenStays : onOpenRooms || onOpenStays}
                  className={`ho-dash-room-tile ${meta.cls}`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-sm font-extrabold tabular-nums text-[#13162b]">
                      {roomNumber(room.roomLabel)}
                    </span>
                    <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden />
                  </div>
                  <span className="truncate text-[10.5px] font-semibold text-[#475569]">
                    {room.roomType || "Room"}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    {meta.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#eef1f8] pt-3 text-[11px] font-semibold text-[#64748b]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />Ready</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-indigo-500" />In stay</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" />Cleaning</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-500" />OOO</span>
      </div>
    </section>
  );
}
