"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { hotelRoomTypeOptions, type HotelRoomType } from "@/lib/demo-hotel";
import { getStayPhase } from "@/lib/hotel-stay";
import type { HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { printHotelRoomQrsWhenReady } from "@/components/hotel/HotelOwnerQrPrint";
import { HotelOwnerRoomForm } from "@/components/hotel/HotelOwnerRoomForm";
import { HotelOwnerRoomsBulkForm } from "@/components/hotel/HotelOwnerRoomsBulkForm";
import { HotelOwnerRoomsCatalog } from "@/components/hotel/HotelOwnerRoomsCatalog";
import { HotelOwnerRoomsPrint, roomsPrintCards } from "@/components/hotel/HotelOwnerRoomsPrint";
import {
  FilterChip,
  readBrowserCookie,
  roomMatchesQuery,
  upcomingStayMap,
  type OwnerRoom,
  type RoomFormPayload,
} from "@/components/hotel/HotelOwnerRoomsPanelParts";
import { HoEmpty, HoNotice, HoPageHead } from "@/components/hotel/HotelOwnerUi";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type Filter = "all" | HotelRoomType;
type SheetBooking = { roomToken: string; checkIn: string; checkOut: string };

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
  const [upcoming, setUpcoming] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyToken, setBusyToken] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [editingToken, setEditingToken] = useState<string | null>(null);
  const [printTokens, setPrintTokens] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      const [roomsRes, bookingsRes] = await Promise.all([
        fetch(`/api/hotel-owner/rooms?slug=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" }),
        fetch(`/api/hotel-owner/bookings?slug=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" }),
      ]);
      const data = await safeReadJson<{ hotel?: { rooms: OwnerRoom[] } }>(roomsRes);
      if (!roomsRes.ok || !data?.ok || !data.hotel) {
        setError(responseError(roomsRes, data, "Couldn't load rooms right now. Please refresh."));
        return;
      }
      setRooms(data.hotel.rooms);
      const sheet = await safeReadJson<{ sheet?: { bookings?: SheetBooking[] } }>(bookingsRes);
      setUpcoming(upcomingStayMap(Array.isArray(sheet?.sheet?.bookings) ? sheet.sheet.bookings : []));
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load rooms right now. Please check your connection."));
    }
  }, [slug]);

  useEffect(() => startClientPoll(load), [load]);

  useEffect(() => {
    if (printTokens.length === 0) return;
    const cards = roomsPrintCards(rooms, printTokens, origin);
    if (cards.length === 0) return;
    return printHotelRoomQrsWhenReady(cards, (ok) => {
      if (!ok) setError("Your browser blocked the print window. Please allow pop-ups and try again.");
      setPrintTokens([]);
    }, true);
  }, [printTokens, rooms, origin]);

  const visible = useMemo(() => {
    const list = rooms.filter((room) => (filter === "all" ? true : room.roomType === filter) && roomMatchesQuery(room, query));
    return [...list].sort((a, b) => a.room.localeCompare(b.room, undefined, { numeric: true }));
  }, [rooms, filter, query]);

  function replaceRoom(room: OwnerRoom) {
    setRooms((current) => current.map((entry) => (entry.roomToken === room.roomToken ? { ...entry, ...room } : entry)));
  }

  async function createRoom(payload: RoomFormPayload) {
    if (busyToken) return;
    setBusyToken("new");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/rooms", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, ...payload }),
      });
      const data = await safeReadJson<{ room?: OwnerRoom }>(response);
      if (!response.ok || !data?.ok || !data.room) {
        setError(responseError(response, data, "Couldn't add this room. Please check the details and try again."));
      } else {
        setRooms((current) => [...current, data.room!]);
        setShowAdd(false);
        setNotice(`${data.room.roomLabel} added (${data.room.roomType}). Print the new QR.`);
        setPrintTokens([data.room.roomToken]);
        onChanged?.();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  async function bulkCreate(payload: { from: string; to: string; roomType: HotelRoomType; floor: string }) {
    if (busyToken) return;
    setBusyToken("bulk");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/rooms", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, action: "bulk", ...payload }),
      });
      const data = await safeReadJson<{ rooms?: OwnerRoom[]; skipped?: number }>(response);
      if (!response.ok || !data?.ok || !data.rooms?.length) {
        setError(responseError(response, data, "Couldn't add rooms. Please check the range and try again."));
      } else {
        setRooms((current) => [...current, ...data.rooms!]);
        setShowBulk(false);
        const skipped = data.skipped ? ` ${data.skipped} existing number(s) skipped.` : "";
        setNotice(`${data.rooms.length} room(s) added.${skipped} Print the new QR codes.`);
        setPrintTokens(data.rooms.map((room) => room.roomToken));
        onChanged?.();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  async function patchRoom(token: string, payload: RoomFormPayload) {
    if (busyToken) return;
    setBusyToken(token);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/rooms", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, token, ...payload }),
      });
      const data = await safeReadJson<{ room?: OwnerRoom }>(response);
      if (!response.ok || !data?.ok || !data.room) {
        setError(responseError(response, data, "Couldn't update room details. Please try again."));
      } else {
        replaceRoom(data.room);
        setEditingToken(null);
        setNotice(`${data.room.roomLabel} updated.`);
        onChanged?.();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  async function setHousekeeping(token: string, housekeeping: HousekeepingStatus) {
    if (busyToken) return;
    setBusyToken(token);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/housekeeping/actions", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, token, housekeeping }),
      });
      const data = await safeReadJson<{ room?: { housekeeping?: HousekeepingStatus } }>(response);
      if (!response.ok || !data?.ok) {
        setError(responseError(response, data, "Couldn't update housekeeping status. Please try again."));
      } else {
        setRooms((current) =>
          current.map((entry) => (entry.roomToken === token ? { ...entry, housekeeping: data.room?.housekeeping || housekeeping } : entry)),
        );
        setNotice("Housekeeping updated.");
        onChanged?.();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  async function savePhoto(token: string, file: File) {
    if (busyToken) return;
    setBusyToken(token);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.set("slug", slug);
      form.set("token", token);
      form.set("photo", file);
      const response = await fetch("/api/hotel-owner/room-photo", {
        method: "POST",
        credentials: "same-origin",
        headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: form,
      });
      const data = await safeReadJson<{ room?: OwnerRoom }>(response);
      if (!response.ok || !data?.ok || !data.room) setError(responseError(response, data, "Couldn't update the room photo. Please try again."));
      else {
        replaceRoom(data.room);
        setNotice("Room photo saved.");
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  async function clearPhoto(token: string) {
    if (busyToken) return;
    setBusyToken(token);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/room-photo", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, token }),
      });
      const data = await safeReadJson<{ room?: OwnerRoom }>(response);
      if (!response.ok || !data?.ok || !data.room) setError(responseError(response, data, "Couldn't remove the room photo. Please try again."));
      else {
        replaceRoom(data.room);
        setNotice("Room photo removed.");
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  async function removeRoom(room: OwnerRoom) {
    if (busyToken) return;
    if (getStayPhase(room) === "active") {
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
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, token: room.roomToken }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) setError(responseError(response, data, "Couldn't delete this room. Please try again."));
      else {
        setRooms((current) => current.filter((entry) => entry.roomToken !== room.roomToken));
        setEditingToken(null);
        setNotice(`${room.roomLabel} deleted.`);
        onChanged?.();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Inventory"
        title="Rooms"
        detail="Add rooms, set type, floor, rate, photo, housekeeping, or mark a room out of order."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setShowBulk((value) => !value);
                setShowAdd(false);
                setEditingToken(null);
              }}
              className="ho-btn-ghost"
            >
              {showBulk ? "Close bulk" : "Bulk add"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAdd((value) => !value);
                setShowBulk(false);
                setEditingToken(null);
              }}
              className="ho-btn"
            >
              {showAdd ? "Close form" : "Add room"}
            </button>
          </div>
        }
      >
        <div className="ho-toolbar">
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
        <label className="mt-3 block text-xs font-medium text-[#5d6578]">
          Search rooms
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Room, label, type, floor, or Wi‑Fi"
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-white px-3 text-sm"
          />
        </label>
      </HoPageHead>

      {showAdd ? (
        <HotelOwnerRoomForm busy={busyToken === "new"} submitLabel="Add room" onCancel={() => setShowAdd(false)} onSubmit={(payload) => void createRoom(payload)} />
      ) : null}
      {showBulk ? (
        <HotelOwnerRoomsBulkForm busy={busyToken === "bulk"} onCancel={() => setShowBulk(false)} onSubmit={(payload) => void bulkCreate(payload)} />
      ) : null}

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}

      {visible.length === 0 ? (
        <HoEmpty title="No rooms match" detail="Change the search, room type, or add a room to this property." />
      ) : (
        <HotelOwnerRoomsCatalog
          rooms={visible}
          origin={origin}
          upcoming={upcoming}
          busyToken={busyToken}
          editingToken={editingToken}
          onEdit={(token) => {
            setShowAdd(false);
            setShowBulk(false);
            setEditingToken(token);
          }}
          onCancelEdit={() => setEditingToken(null)}
          onSave={(token, payload) => void patchRoom(token, payload)}
          onDelete={(room) => void removeRoom(room)}
          onHousekeeping={(token, status) => void setHousekeeping(token, status)}
          onPickPhoto={(token, file) => void savePhoto(token, file)}
          onClearPhoto={(token) => void clearPhoto(token)}
        />
      )}

      <HotelOwnerRoomsPrint rooms={rooms} origin={origin} />
    </div>
  );
}
