"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { type HotelRoomType } from "@/lib/demo-hotel";
import { getStayPhase } from "@/lib/hotel-stay";
import type { HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { roomIsOutOfOrder } from "@/lib/hotel-room-fields";
import { printHotelRoomQrsWhenReady } from "@/components/hotel/HotelOwnerQrPrint";
import { HotelOwnerRoomForm } from "@/components/hotel/HotelOwnerRoomForm";
import { HotelOwnerRoomsBulkForm } from "@/components/hotel/HotelOwnerRoomsBulkForm";
import { HotelOwnerRoomsCatalog } from "@/components/hotel/HotelOwnerRoomsCatalog";
import { HotelOwnerRoomsPrint, roomsPrintCards } from "@/components/hotel/HotelOwnerRoomsPrint";
import { HotelOwnerRoomsHero, type RoomsKpis } from "@/components/hotel/HotelOwnerRoomsHero";
import {
  HotelOwnerRoomsToolbar,
  type RoomHkFilter,
  type RoomSort,
  type RoomStayFilter,
  type RoomTypeFilter,
  type RoomViewMode,
} from "@/components/hotel/HotelOwnerRoomsToolbar";
import {
  postRoomJson,
  readBrowserCookie,
  roomMatchesQuery,
  upcomingStayMap,
  type OwnerRoom,
  type RoomFormPayload,
} from "@/components/hotel/HotelOwnerRoomsPanelParts";
import { HoConfirmModal } from "@/components/hotel/HoConfirmModal";
import { HoEmpty, HoNotice } from "@/components/hotel/HotelOwnerUi";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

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
  const [typeFilter, setTypeFilter] = useState<RoomTypeFilter>("all");
  const [stayFilter, setStayFilter] = useState<RoomStayFilter>("all");
  const [hkFilter, setHkFilter] = useState<RoomHkFilter>("all");
  const [sort, setSort] = useState<RoomSort>("number");
  const [viewMode, setViewMode] = useState<RoomViewMode>("cards");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [toast, setToast] = useState("");
  const [busyToken, setBusyToken] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [editingToken, setEditingToken] = useState<string | null>(null);
  const [printTokens, setPrintTokens] = useState<string[]>([]);
  const [pendingDelete, setPendingDelete] = useState<OwnerRoom | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);

  const load = useCallback(async (showSpin = false) => {
    if (showSpin) setLoading(true);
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
    } finally {
      if (showSpin) setLoading(false);
    }
  }, [slug]);

  useEffect(() => startClientPoll(() => load(false)), [load]);

  useEffect(() => {
    if (printTokens.length === 0) return;
    const cards = roomsPrintCards(rooms, printTokens, origin);
    if (cards.length === 0) return;
    return printHotelRoomQrsWhenReady(cards, (ok) => {
      if (!ok) setError("Your browser blocked the print window. Please allow pop-ups and try again.");
      setPrintTokens([]);
    }, true);
  }, [printTokens, rooms, origin]);

  const kpis = useMemo<RoomsKpis>(() => {
    const total = rooms.length;
    const totalCapacity = rooms.reduce((s, r) => s + (r.maxGuests || 2), 0);
    const occupied = rooms.filter((r) => getStayPhase(r) === "active").length;
    const ooo = rooms.filter((r) => roomIsOutOfOrder(r)).length;
    const availableReady = rooms.filter((r) => !roomIsOutOfOrder(r) && getStayPhase(r) !== "active" && (r.housekeeping || "ready") === "ready").length;
    const needsCleaning = rooms.filter((r) => (r.housekeeping || "ready") !== "ready").length;
    const rates = rooms.map((r) => Number(r.effectiveRate) || 0).filter((v) => v > 0);
    const avgRate = rates.length > 0 ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : 0;
    return { total, totalCapacity, availableReady, occupied, needsCleaning, ooo, avgRate };
  }, [rooms]);

  const visible = useMemo(() => {
    const list = rooms.filter((room) => {
      if (typeFilter !== "all" && room.roomType !== typeFilter) return false;
      const occupied = getStayPhase(room) === "active";
      const ooo = roomIsOutOfOrder(room);
      if (stayFilter === "occupied" && !occupied) return false;
      if (stayFilter === "ooo" && !ooo) return false;
      if (stayFilter === "vacant" && (occupied || ooo)) return false;
      const hk = room.housekeeping || "ready";
      if (hkFilter === "needs_cleaning" && hk === "ready") return false;
      if (hkFilter !== "all" && hkFilter !== "needs_cleaning" && hk !== hkFilter) return false;
      return roomMatchesQuery(room, query);
    });
    return [...list].sort((a, b) => {
      if (sort === "rate_desc") return (b.effectiveRate || 0) - (a.effectiveRate || 0);
      if (sort === "rate_asc") return (a.effectiveRate || 0) - (b.effectiveRate || 0);
      return a.room.localeCompare(b.room, undefined, { numeric: true });
    });
  }, [rooms, typeFilter, stayFilter, hkFilter, query, sort]);

  const hasFilters = Boolean(query.trim() || typeFilter !== "all" || stayFilter !== "all" || hkFilter !== "all");
  const resetFilters = () => { setQuery(""); setTypeFilter("all"); setStayFilter("all"); setHkFilter("all"); setSort("number"); };

  function replaceRoom(room: OwnerRoom) {
    setRooms((current) => current.map((e) => (e.roomToken === room.roomToken ? { ...e, ...room } : e)));
  }

  async function createRoom(payload: RoomFormPayload) {
    if (busyToken) return;
    setBusyToken("new"); setError(""); setNotice("");
    try {
      const response = await postRoomJson("/api/hotel-owner/rooms", "POST", { slug, ...payload });
      const data = await safeReadJson<{ room?: OwnerRoom }>(response);
      if (!response.ok || !data?.ok || !data.room) setError(responseError(response, data, "Couldn't add this room."));
      else {
        setRooms((current) => [...current, data.room!]);
        setShowAdd(false);
        setNotice(`${data.room.roomLabel} added (${data.room.roomType}). Print the new QR.`);
        setPrintTokens([data.room.roomToken]);
        onChanged?.();
      }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyToken(""); }
  }

  async function bulkCreate(payload: { from: string; to: string; roomType: HotelRoomType; floor: string }) {
    if (busyToken) return;
    setBusyToken("bulk"); setError(""); setNotice("");
    try {
      const response = await postRoomJson("/api/hotel-owner/rooms", "POST", { slug, action: "bulk", ...payload });
      const data = await safeReadJson<{ rooms?: OwnerRoom[]; skipped?: number }>(response);
      if (!response.ok || !data?.ok || !data.rooms?.length) setError(responseError(response, data, "Couldn't add rooms."));
      else {
        setRooms((current) => [...current, ...data.rooms!]);
        setShowBulk(false);
        setNotice(`${data.rooms.length} room(s) added.${data.skipped ? ` ${data.skipped} skipped.` : ""} Print the new QR codes.`);
        setPrintTokens(data.rooms.map((r) => r.roomToken));
        onChanged?.();
      }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyToken(""); }
  }

  async function patchRoom(token: string, payload: RoomFormPayload) {
    if (busyToken) return;
    setBusyToken(token); setError(""); setNotice("");
    try {
      const response = await postRoomJson("/api/hotel-owner/rooms", "PATCH", { slug, token, ...payload });
      const data = await safeReadJson<{ room?: OwnerRoom }>(response);
      if (!response.ok || !data?.ok || !data.room) setError(responseError(response, data, "Couldn't update room details."));
      else { replaceRoom(data.room); setEditingToken(null); setNotice(`${data.room.roomLabel} updated.`); onChanged?.(); }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyToken(""); }
  }

  async function setHousekeeping(token: string, housekeeping: HousekeepingStatus) {
    if (busyToken) return;
    setBusyToken(token); setError(""); setNotice("");
    try {
      const response = await postRoomJson("/api/housekeeping/actions", "POST", { slug, token, housekeeping });
      const data = await safeReadJson<{ room?: { housekeeping?: HousekeepingStatus } }>(response);
      if (!response.ok || !data?.ok) setError(responseError(response, data, "Couldn't update housekeeping status."));
      else {
        setRooms((c) => c.map((e) => (e.roomToken === token ? { ...e, housekeeping: data.room?.housekeeping || housekeeping } : e)));
        showToast("Housekeeping updated");
        onChanged?.();
      }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyToken(""); }
  }

  async function savePhoto(token: string, file: File) {
    if (busyToken) return;
    setBusyToken(token); setError(""); setNotice("");
    try {
      const form = new FormData();
      form.set("slug", slug); form.set("token", token); form.set("photo", file);
      const res = await fetch("/api/hotel-owner/room-photo", { method: "POST", credentials: "same-origin", headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") }, body: form });
      const data = await safeReadJson<{ room?: OwnerRoom }>(res);
      if (!res.ok || !data?.ok || !data.room) setError(responseError(res, data, "Couldn't update the room photo."));
      else { replaceRoom(data.room); showToast("Room photo saved"); }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyToken(""); }
  }

  async function clearPhoto(token: string) {
    if (busyToken) return;
    setBusyToken(token); setError(""); setNotice("");
    try {
      const res = await postRoomJson("/api/hotel-owner/room-photo", "DELETE", { slug, token });
      const data = await safeReadJson<{ room?: OwnerRoom }>(res);
      if (!res.ok || !data?.ok || !data.room) setError(responseError(res, data, "Couldn't remove the room photo."));
      else { replaceRoom(data.room); showToast("Room photo removed"); }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusyToken(""); }
  }

  function requestRemoveRoom(room: OwnerRoom) {
    if (busyToken) return;
    if (getStayPhase(room) === "active") { setError("Check out the guest on Front desk / Stays before deleting this room."); return; }
    setPendingDelete(room);
  }

  async function removeRoom(room: OwnerRoom) {
    if (busyToken) return;
    setBusyToken(room.roomToken); setError(""); setNotice("");
    try {
      const res = await postRoomJson("/api/hotel-owner/rooms", "DELETE", { slug, token: room.roomToken });
      const data = await safeReadJson<object>(res);
      setPendingDelete(null);
      if (!res.ok || !data?.ok) setError(responseError(res, data, "Couldn't delete this room."));
      else { setRooms((c) => c.filter((e) => e.roomToken !== room.roomToken)); setEditingToken(null); setNotice(`${room.roomLabel} deleted.`); onChanged?.(); }
    } catch (err) { setPendingDelete(null); setError(friendlyFetchError(err)); }
    finally { setBusyToken(""); }
  }

  return (
    <div className="space-y-4">
      <HotelOwnerRoomsHero
        kpis={kpis} loading={loading} showAdd={showAdd} showBulk={showBulk}
        onToggleAdd={() => { setShowAdd((v) => !v); setShowBulk(false); setEditingToken(null); }}
        onToggleBulk={() => { setShowBulk((v) => !v); setShowAdd(false); setEditingToken(null); }}
        onRefresh={() => void load(true)}
        onFilterReady={() => { setStayFilter("vacant"); setHkFilter("ready"); }}
        onFilterCleaning={() => { setStayFilter("all"); setHkFilter("needs_cleaning"); }}
      />

      {showAdd ? (
        <div className="rounded-[22px] border border-[#e4e9f5] bg-white p-5 shadow-sm">
          <HotelOwnerRoomForm busy={busyToken === "new"} submitLabel="Add room" onCancel={() => setShowAdd(false)} onSubmit={(p) => void createRoom(p)} />
        </div>
      ) : null}
      {showBulk ? (
        <div className="rounded-[22px] border border-[#e4e9f5] bg-white p-5 shadow-sm">
          <HotelOwnerRoomsBulkForm busy={busyToken === "bulk"} onCancel={() => setShowBulk(false)} onSubmit={(p) => void bulkCreate(p)} />
        </div>
      ) : null}

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}

      <HotelOwnerRoomsToolbar
        rooms={rooms} typeFilter={typeFilter} stayFilter={stayFilter} hkFilter={hkFilter}
        query={query} sort={sort} viewMode={viewMode} hasFilters={hasFilters}
        onTypeFilter={setTypeFilter} onStayFilter={setStayFilter} onHkFilter={setHkFilter}
        onQuery={setQuery} onSort={setSort} onViewMode={setViewMode} onReset={resetFilters}
      />

      {visible.length === 0 ? (
        <HoEmpty title="No rooms match" detail="Change the search, room type, status, or add a room to this property." />
      ) : (
        <HotelOwnerRoomsCatalog
          rooms={visible} origin={origin} upcoming={upcoming} busyToken={busyToken}
          editingToken={editingToken} viewMode={viewMode}
          onEdit={(t) => { setShowAdd(false); setShowBulk(false); setEditingToken(t); }}
          onCancelEdit={() => setEditingToken(null)}
          onSave={(t, p) => void patchRoom(t, p)}
          onDelete={(r) => requestRemoveRoom(r)}
          onHousekeeping={(t, s) => void setHousekeeping(t, s)}
          onPickPhoto={(t, f) => void savePhoto(t, f)}
          onClearPhoto={(t) => void clearPhoto(t)}
          onCopied={showToast}
        />
      )}

      <HotelOwnerRoomsPrint rooms={rooms} origin={origin} />
      <HoConfirmModal
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete ${pendingDelete.roomLabel}?` : "Delete room?"}
        detail="Door QR for this room will stop working immediately. Existing settled bills remain archived."
        confirmLabel="Delete room"
        tone="danger"
        busy={Boolean(pendingDelete && busyToken === pendingDelete.roomToken)}
        onCancel={() => { if (!busyToken) setPendingDelete(null); }}
        onConfirm={() => { if (pendingDelete) void removeRoom(pendingDelete); }}
      />
      {toast ? (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[60] rounded-full bg-[#13162b] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_14px_32px_rgba(15,23,42,0.3)]">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
