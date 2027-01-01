"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { addDateKey, istDateKey } from "@/lib/hotel-booking-dates";
import {
  cellKind,
  HotelOwnerSheetGrid,
  type SheetBooking,
  type SheetRoom,
} from "@/components/hotel/HotelOwnerSheetGrid";
import { type SheetFormState } from "@/components/hotel/HotelOwnerSheetForm";
import { type BookingCheckInTarget } from "@/components/hotel/HotelOwnerBookingCheckIn";
import { HotelOwnerBookingLists } from "@/components/hotel/HotelOwnerBookingLists";
import { HotelOwnerBookingConfirmCard } from "@/components/hotel/HotelOwnerBookingConfirmCard";
import { HotelOwnerSheetDayList } from "@/components/hotel/HotelOwnerSheetDayList";
import { HotelOwnerSheetModal } from "@/components/hotel/HotelOwnerSheetModal";
import { HotelOwnerSheetHero } from "@/components/hotel/HotelOwnerSheetHero";
import { HotelOwnerSheetFilters } from "@/components/hotel/HotelOwnerSheetFilters";
import { HotelOwnerBookingDrawer } from "@/components/hotel/HotelOwnerBookingDrawer";
import {
  computeSheetKpis,
  exportBookingsCsv,
  extractRoomTypes,
  filterCalendarRooms,
  type SheetSort,
  type SheetSourceFilter,
  type SheetStatusFilter,
  type SheetViewTab,
} from "@/components/hotel/hotel-sheet-utils";
import { HoEmpty, HoNotice } from "@/components/hotel/HotelOwnerUi";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import { bookingToSheetForm, createSheetForm, sheetFormPayload } from "@/lib/hotel-sheet-helpers";

type SheetPayload = { rooms: SheetRoom[]; bookings: SheetBooking[]; cancelled?: SheetBooking[] };

function formatSyncTime(ms: number) {
  if (!ms) return "";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(ms));
}

export function HotelOwnerSheetPanel({ slug, hotelName }: { slug: string; hotelName?: string }) {
  const today = istDateKey();
  const [sheet, setSheet] = useState<SheetPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const [rangeStart, setRangeStart] = useState(today);
  const [selectedDay, setSelectedDay] = useState(today);
  const [windowDays, setWindowDays] = useState(14);
  const [selectedToken, setSelectedToken] = useState("");

  const [view, setView] = useState<SheetViewTab>("day");
  const [roomType, setRoomType] = useState("all");
  const [statusFilter, setStatusFilter] = useState<SheetStatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<SheetSourceFilter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SheetSort>("checkin_asc");

  const [form, setForm] = useState<SheetFormState | null>(null);
  const [checkInBooking, setCheckInBooking] = useState<BookingCheckInTarget | null>(null);
  const [cancelTarget, setCancelTarget] = useState<SheetBooking | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<SheetBooking | null>(null);
  const [drawerBooking, setDrawerBooking] = useState<SheetBooking | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const modalOpen = Boolean(checkInBooking || cancelTarget || form);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || busy) return;
      setCheckInBooking(null);
      setCancelTarget(null);
      setForm(null);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [modalOpen, busy]);

  const load = useCallback(async (showSpin = false) => {
    if (showSpin) setLoading(true);
    try {
      const res = await fetch(`/api/hotel-owner/bookings?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ sheet?: SheetPayload }>(res);
      if (!res.ok || !data?.ok || !data.sheet) {
        setError(responseError(res, data, "Couldn't load your bookings right now. Please refresh."));
        return;
      }
      setSheet(data.sheet);
      setError("");
      setLastSyncedAt(Date.now());
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load your bookings right now. Please check your connection."));
    } finally {
      if (showSpin) setLoading(false);
    }
  }, [slug]);

  useEffect(() => startClientPoll(() => load(false), 8000), [load]);

  const days = useMemo(() => Array.from({ length: windowDays }, (_, i) => addDateKey(rangeStart, i)), [rangeStart, windowDays]);
  const rooms = useMemo(() => sheet?.rooms || [], [sheet]);
  const bookings = useMemo(() => sheet?.bookings || [], [sheet]);
  const cancelled = useMemo(() => sheet?.cancelled || [], [sheet]);
  const roomTypes = useMemo(() => extractRoomTypes(rooms), [rooms]);
  const kpis = useMemo(() => computeSheetKpis(rooms, bookings, today), [rooms, bookings, today]);
  const filteredRooms = useMemo(
    () => filterCalendarRooms(rooms, bookings, selectedDay, { roomType, status: statusFilter, source: sourceFilter }),
    [rooms, bookings, selectedDay, roomType, statusFilter, sourceFilter],
  );
  const dayRows = useMemo(
    () => filteredRooms.map((room) => ({ room, cell: cellKind(room, bookings, selectedDay) })),
    [filteredRooms, bookings, selectedDay],
  );
  const hasFilters = Boolean(query.trim() || roomType !== "all" || statusFilter !== "all" || sourceFilter !== "all");

  const openCreate = (roomToken = "", checkIn = selectedDay) => {
    setDrawerBooking(null); setCheckInBooking(null); setCancelTarget(null); setError(""); setNotice("");
    setForm(createSheetForm(rooms, today, roomToken, checkIn));
  };
  const openEdit = (booking: SheetBooking) => {
    setDrawerBooking(null); setCheckInBooking(null); setCancelTarget(null); setError(""); setNotice("");
    setForm(bookingToSheetForm(booking));
  };
  const openCancel = (booking: SheetBooking) => {
    setDrawerBooking(null); setForm(null); setCheckInBooking(null); setError(""); setNotice("");
    setCancelTarget(booking);
  };
  const openCheckIn = (target: BookingCheckInTarget) => {
    setDrawerBooking(null); setForm(null); setCancelTarget(null); setError(""); setNotice("");
    setCheckInBooking(target);
  };

  async function saveBooking(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/bookings", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify(sheetFormPayload(slug, form)),
      });
      const data = await safeReadJson<{ booking?: SheetBooking; confirmation?: string }>(response);
      if (!response.ok || !data?.ok || !data.booking) {
        setError(responseError(response, data, "Couldn't save this booking. Please check the details and try again."));
      } else {
        setNotice(data.confirmation || (form.id ? `${data.booking.roomLabel} booking updated.` : `${data.booking.roomLabel} booked for ${data.booking.guestName}.`));
        setForm(null);
        if (!form.id) setConfirmTarget(data.booking);
        setSelectedToken(data.booking.roomToken);
        setSelectedDay(data.booking.checkIn);
        await load(false);
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmBooking(target: SheetBooking) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const res = await fetch("/api/hotel-owner/bookings", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, action: "confirm", id: target.id }),
      });
      const data = await safeReadJson<{ booking?: SheetBooking; confirmation?: string }>(res);
      if (!res.ok || !data?.ok || !data.booking) {
        setError(responseError(res, data, "Couldn't confirm this booking right now."));
      } else {
        setNotice(data.confirmation || `${data.booking.roomLabel} booking confirmed.`);
        setConfirmTarget(data.booking);
        setDrawerBooking(null);
        await load(false);
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  async function cancelBooking(reason: string) {
    if (!cancelTarget || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/bookings", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, action: "cancel", id: cancelTarget.id, cancelReason: reason }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) {
        setError(responseError(response, data, "Couldn't cancel this booking right now. Please try again."));
      } else {
        setNotice(`${cancelTarget.roomLabel} booking cancelled.`);
        setForm(null); setCancelTarget(null);
        await load(false);
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  const handleCopy = async (value: string, label: string) => {
    try { await navigator.clipboard.writeText(value); showToast(label); }
    catch { showToast("Copy failed — select manually"); }
  };

  const handleExport = () => {
    const active = bookings.filter((b) => b.checkOut > today);
    if (active.length === 0) return;
    exportBookingsCsv(active, hotelName || "hotel", today);
    showToast(`Exported ${active.length} booking${active.length === 1 ? "" : "s"} to CSV`);
  };

  const resetFilters = () => {
    setQuery(""); setRoomType("all"); setStatusFilter("all"); setSourceFilter("all"); setSort("checkin_asc");
  };

  if (!sheet && !error) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-3xl bg-[#e8ecf4]" />
        <div className="h-24 animate-pulse rounded-2xl bg-[#eef1f7]" />
        <div className="h-72 animate-pulse rounded-2xl bg-[#f1f5f9]" />
      </div>
    );
  }

  const upcomingBookings = bookings.filter((b) => b.checkOut > today);
  const drawerRoom = drawerBooking ? rooms.find((r) => r.roomToken === drawerBooking.roomToken) : undefined;

  return (
    <div className="space-y-4">
      <HotelOwnerSheetHero
        hotelName={hotelName}
        kpis={kpis}
        loading={loading}
        canExport={upcomingBookings.length > 0}
        exportCount={upcomingBookings.length}
        lastSyncedLabel={formatSyncTime(lastSyncedAt)}
        onBookNew={() => openCreate()}
        onExport={handleExport}
        onJumpToday={() => { setRangeStart(today); setSelectedDay(today); }}
        onRefresh={() => void load(true)}
        onOpenPending={() => setView("pending")}
        onFilterFree={() => { setSelectedDay(today); setRangeStart(today); setStatusFilter("available"); setView("day"); }}
      />

      {!modalOpen && error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}
      {confirmTarget ? (
        <HotelOwnerBookingConfirmCard
          slug={slug} hotelName={hotelName} booking={confirmTarget} busy={busy}
          onConfirm={(b) => void confirmBooking(b)} onDismiss={() => setConfirmTarget(null)}
        />
      ) : null}

      <HotelOwnerSheetModal
        slug={slug} rooms={rooms} today={today} busy={busy} error={error}
        checkInBooking={checkInBooking} cancelTarget={cancelTarget} form={form}
        onCloseAll={() => { setCheckInBooking(null); setCancelTarget(null); setForm(null); }}
        onCloseCheckIn={() => { setCheckInBooking(null); setError(""); }}
        onCloseCancel={() => { setCancelTarget(null); setError(""); }}
        onCloseForm={() => { setForm(null); setError(""); }}
        onError={setError}
        onCheckInDone={(msg) => { setCheckInBooking(null); setError(""); setNotice(msg); void load(false); }}
        onConfirmCancel={(reason) => void cancelBooking(reason)}
        onChangeForm={setForm}
        onSubmitForm={(event) => void saveBooking(event)}
      />

      <HotelOwnerSheetFilters
        today={today} rangeStart={rangeStart} selectedDay={selectedDay} windowDays={windowDays}
        roomTypes={roomTypes} roomType={roomType} status={statusFilter} source={sourceFilter}
        query={query} sort={sort} view={view}
        counts={{ day: dayRows.length, upcoming: upcomingBookings.length, pending: kpis.unconfirmedCount, cancelled: cancelled.length }}
        hasFilters={hasFilters}
        onRangeStart={setRangeStart} onSelectedDay={setSelectedDay} onWindowDays={setWindowDays}
        onRoomType={setRoomType} onStatus={setStatusFilter} onSource={setSourceFilter}
        onQuery={setQuery} onSort={setSort} onView={setView} onReset={resetFilters}
      />

      {rooms.length === 0 ? (
        <HoEmpty title="No rooms on this property" detail="Add rooms first, then book them here." />
      ) : (
        <HotelOwnerSheetGrid
          rooms={filteredRooms} allRoomsCount={rooms.length} bookings={bookings} days={days}
          today={today} selectedDay={selectedDay} selectedToken={selectedToken}
          activeStatus={statusFilter} onFilterStatus={setStatusFilter}
          onSelect={(room, day) => {
            setSelectedToken(room.roomToken); setSelectedDay(day);
            const cell = cellKind(room, bookings, day);
            if (cell.kind === "available" || cell.kind === "checkout") openCreate(room.roomToken, day);
            if (cell.booking) setDrawerBooking(cell.booking);
          }}
        />
      )}

      {view === "day" ? (
        <HotelOwnerSheetDayList
          slug={slug} hotelName={hotelName} selectedDay={selectedDay} dayRows={dayRows}
          today={today} busy={busy} onCreate={openCreate} onDetails={setDrawerBooking}
          onEdit={openEdit} onConfirm={(b) => void confirmBooking(b)} onCancelBooking={openCancel}
          onCheckIn={openCheckIn}
        />
      ) : (
        <HotelOwnerBookingLists
          slug={slug} hotelName={hotelName} bookings={bookings} cancelled={cancelled}
          rooms={rooms} today={today} query={query} roomType={roomType} source={sourceFilter}
          sort={sort} busy={busy} mode={view} onDetails={setDrawerBooking}
          onEdit={openEdit} onConfirm={(b) => void confirmBooking(b)} onCancel={openCancel}
          onCheckIn={(b, r) => openCheckIn({ id: b.id, roomLabel: r.roomLabel, guestName: b.guestName, guestPhone: b.guestPhone, guestEmail: b.guestEmail || "", checkOut: b.checkOut })}
        />
      )}

      {drawerBooking ? (
        <HotelOwnerBookingDrawer
          slug={slug} hotelName={hotelName} booking={drawerBooking} room={drawerRoom}
          today={today} busy={busy} onClose={() => setDrawerBooking(null)}
          onEdit={openEdit} onConfirm={(b) => void confirmBooking(b)} onCancel={openCancel}
          onCheckIn={(b, r) => openCheckIn({ id: b.id, roomLabel: r.roomLabel, guestName: b.guestName, guestPhone: b.guestPhone, guestEmail: b.guestEmail || "", checkOut: b.checkOut })}
          onCopy={(v, l) => void handleCopy(v, l)}
        />
      ) : null}

      {toast ? (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[60] rounded-full bg-[#13162b] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_14px_32px_rgba(15,23,42,0.3)]">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
