"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  hotelRoomTypeOptions,
  type HotelRoomType,
} from "@/lib/demo-hotel";
import {
  formatHousekeepingStatus,
  type HousekeepingStatus,
} from "@/lib/hotel-housekeeping";
import { getStayPhase } from "@/lib/hotel-stay";

type OwnerRoom = {
  room: string;
  roomLabel: string;
  roomType: HotelRoomType;
  roomToken: string;
  checkInAt: string;
  checkOutAt: string;
  housekeeping?: HousekeepingStatus;
  guestNameMasked: string;
  wifiName: string;
  qrPath: string;
};

type Filter = "all" | HotelRoomType;

export function HotelOwnerRoomsPanel({
  slug,
  origin,
  onChanged,
}: {
  slug: string;
  origin: string;
  onChanged?: () => void;
}) {
  const [rooms, setRooms] = useState<OwnerRoom[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyToken, setBusyToken] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editingToken, setEditingToken] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/hotel-owner/rooms?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      hotel?: { rooms: OwnerRoom[] };
    };
    if (!res.ok || !data.ok || !data.hotel) {
      setError(data.error || "Could not load rooms.");
      return;
    }
    setRooms(data.hotel.rooms);
    setError("");
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const list = filter === "all" ? rooms : rooms.filter((room) => room.roomType === filter);
    return [...list].sort((a, b) => a.room.localeCompare(b.room, undefined, { numeric: true }));
  }, [rooms, filter]);

  async function createRoom(payload: { room: string; roomLabel: string; roomType: HotelRoomType }) {
    if (busyToken) return;
    setBusyToken("new");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/rooms", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, ...payload }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; room?: OwnerRoom };
      if (!response.ok || !data.ok || !data.room) {
        setError(data.error || "Could not add room.");
      } else {
        setRooms((current) => [...current, data.room!]);
        setShowAdd(false);
        setNotice(`${data.room.roomLabel} added (${data.room.roomType}). Print the new QR.`);
        onChanged?.();
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyToken("");
    }
  }

  async function patchRoom(
    token: string,
    payload: { room: string; roomLabel: string; roomType: HotelRoomType },
  ) {
    if (busyToken) return;
    setBusyToken(token);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/rooms", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, token, ...payload }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; room?: OwnerRoom };
      if (!response.ok || !data.ok || !data.room) {
        setError(data.error || "Could not update room.");
      } else {
        setRooms((current) =>
          current.map((entry) => (entry.roomToken === data.room!.roomToken ? { ...entry, ...data.room! } : entry)),
        );
        setEditingToken(null);
        setNotice(`${data.room.roomLabel} updated.`);
        onChanged?.();
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyToken("");
    }
  }

  async function removeRoom(room: OwnerRoom) {
    if (busyToken) return;
    const phase = getStayPhase(room);
    if (phase === "active") {
      setError("Check out the guest on Front desk / Stays before deleting this room.");
      return;
    }
    if (!window.confirm(`Delete ${room.roomLabel}? Door QR for this room will stop working.`)) return;
    setBusyToken(room.roomToken);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/rooms", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, token: room.roomToken }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error || "Could not delete room.");
      } else {
        setRooms((current) => current.filter((entry) => entry.roomToken !== room.roomToken));
        setEditingToken(null);
        setNotice(`${room.roomLabel} deleted.`);
        onChanged?.();
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyToken("");
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <section className="ha-surface px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="ha-display text-2xl tracking-tight">Rooms</h2>
            <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
              Add rooms, set type (Standard / Deluxe / Suite…), edit label, or delete vacant rooms.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAdd((v) => !v);
              setEditingToken(null);
            }}
            className="h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white"
          >
            {showAdd ? "Close form" : "Add room"}
          </button>
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <FilterChip label="All" selected={filter === "all"} count={rooms.length} onClick={() => setFilter("all")} />
          {hotelRoomTypeOptions.map((type) => (
            <FilterChip
              key={type}
              label={type}
              selected={filter === type}
              count={rooms.filter((room) => room.roomType === type).length}
              onClick={() => setFilter(type)}
            />
          ))}
        </div>
      </section>

      {showAdd ? (
        <RoomForm
          busy={busyToken === "new"}
          submitLabel="Add room"
          onCancel={() => setShowAdd(false)}
          onSubmit={(payload) => void createRoom(payload)}
        />
      ) : null}

      {error ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}
      {notice ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice}
        </p>
      ) : null}

      {visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-neutral-300 bg-white px-5 py-12 text-center text-sm text-neutral-600">
          No rooms in this type.
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((room) => {
            const phase = getStayPhase(room);
            const href = origin ? `${origin}${room.qrPath}` : room.qrPath;
            return (
              <li key={room.roomToken} className="rounded-3xl border border-neutral-200 bg-white px-5 py-4">
                {editingToken === room.roomToken ? (
                  <RoomForm
                    busy={busyToken === room.roomToken}
                    initial={room}
                    submitLabel="Save room"
                    onCancel={() => setEditingToken(null)}
                    onSubmit={(payload) => void patchRoom(room.roomToken, payload)}
                  />
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold tracking-tight">{room.roomLabel}</p>
                      <p className="mt-1 text-sm text-neutral-600">
                        #{room.room} · {room.roomType} · {phase === "active" ? "Occupied" : "Vacant"} ·{" "}
                        {formatHousekeepingStatus(room.housekeeping)}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500 truncate">{href}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!!busyToken}
                        onClick={() => {
                          setShowAdd(false);
                          setEditingToken(room.roomToken);
                        }}
                        className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyToken === room.roomToken}
                        onClick={() => void removeRoom(room)}
                        className="h-10 rounded-full border border-red-200 px-4 text-sm font-semibold text-red-700 disabled:opacity-60"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function FilterChip({
  label,
  selected,
  count,
  onClick,
}: {
  label: string;
  selected: boolean;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 shrink-0 rounded-full px-4 text-xs font-semibold ${
        selected ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white"
      }`}
    >
      {label}
      <span className={`ml-1 ${selected ? "text-neutral-300" : "text-neutral-500"}`}>{count}</span>
    </button>
  );
}

function RoomForm({
  busy,
  initial,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  busy: boolean;
  initial?: OwnerRoom;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (payload: { room: string; roomLabel: string; roomType: HotelRoomType }) => void;
}) {
  return (
    <form
      className="rounded-3xl border border-neutral-200 bg-neutral-50 px-5 py-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        const roomType = String(data.get("roomType") || "Standard") as HotelRoomType;
        if (!hotelRoomTypeOptions.includes(roomType)) return;
        onSubmit({
          room: String(data.get("room") || ""),
          roomLabel: String(data.get("roomLabel") || ""),
          roomType,
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-xs font-medium text-neutral-700">
          Room number
          <input
            name="room"
            required
            maxLength={8}
            defaultValue={initial?.room || ""}
            placeholder="e.g. 206"
            className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-neutral-700">
          Label
          <input
            name="roomLabel"
            maxLength={40}
            defaultValue={initial?.roomLabel || ""}
            placeholder="Room 206 (optional)"
            className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-neutral-700">
          Room type
          <select
            name="roomType"
            required
            defaultValue={initial?.roomType || "Standard"}
            className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          >
            {hotelRoomTypeOptions.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy}
          className="h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : submitLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="h-11 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </form>
  );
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
