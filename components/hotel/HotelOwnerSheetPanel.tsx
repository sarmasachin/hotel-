"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { addDateKey, formatSheetDate, istDateKey } from "@/lib/hotel-booking-dates";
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
import { HoEmpty, HoNotice, HoPageHead } from "@/components/hotel/HotelOwnerUi";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type SheetPayload = { rooms: SheetRoom[]; bookings: SheetBooking[]; cancelled?: SheetBooking[] };

const EMPTY_FORM: SheetFormState = {
  id: "",
  roomToken: "",
  guestName: "",
  guestPhone: "",
  guestEmail: "",
  checkIn: "",
  checkOut: "",
  mealPlan: "EP",
  persons: "2",
  extraService: "",
  idNote: "",
  advance: "0",
};

export function HotelOwnerSheetPanel({ slug, hotelName }: { slug: string; hotelName?: string }) {
  const today = istDateKey();
  const [sheet, setSheet] = useState<SheetPayload | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [rangeStart, setRangeStart] = useState(today);
  const [selectedDay, setSelectedDay] = useState(today);
  const [selectedToken, setSelectedToken] = useState("");
  const [form, setForm] = useState<SheetFormState | null>(null);
  const [checkInBooking, setCheckInBooking] = useState<BookingCheckInTarget | null>(null);
  const [query, setQuery] = useState("");
  const [cancelTarget, setCancelTarget] = useState<SheetBooking | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<SheetBooking | null>(null);
  const [view, setView] = useState<"day" | "upcoming" | "cancelled">("day");
  const modalOpen = Boolean(checkInBooking || cancelTarget || form);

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

  const load = useCallback(async () => {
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
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load your bookings right now. Please check your connection."));
    }
  }, [slug]);

  useEffect(() => startClientPoll(load, 8000), [load]);

  const days = useMemo(() => Array.from({ length: 14 }, (_, index) => addDateKey(rangeStart, index)), [rangeStart]);
  const rooms = sheet?.rooms || [];
  const bookings = sheet?.bookings || [];
  const selectedRoom = rooms.find((room) => room.roomToken === selectedToken) || null;
  const selectedCell = selectedRoom ? cellKind(selectedRoom, bookings, selectedDay) : null;
  const dayRows = rooms.map((room) => ({ room, cell: cellKind(room, bookings, selectedDay) }));

  function openCreate(roomToken = "", checkIn = selectedDay) {
    const start = checkIn < today ? today : checkIn;
    setCheckInBooking(null);
    setCancelTarget(null);
    setError("");
    setForm({
      ...EMPTY_FORM,
      roomToken: roomToken || rooms.find((room) => room.roomStatus !== "out_of_order")?.roomToken || rooms[0]?.roomToken || "",
      checkIn: start,
      checkOut: addDateKey(start, 1),
      mealPlan: "EP",
      persons: "2",
      extraService: "",
      idNote: "",
      advance: "0",
    });
    setNotice("");
  }

  function openEdit(booking: SheetBooking) {
    setCheckInBooking(null);
    setCancelTarget(null);
    setError("");
    setForm({
      id: booking.id,
      roomToken: booking.roomToken,
      guestName: booking.guestName,
      guestPhone: booking.guestPhone,
      guestEmail: booking.guestEmail || "",
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      mealPlan: booking.mealPlan || "EP",
      persons: String(booking.persons || 1),
      extraService: booking.extraService || "",
      idNote: booking.idNote || "",
      advance: String(booking.advance || 0),
    });
    setNotice("");
  }

  function openCancel(booking: SheetBooking) {
    setForm(null);
    setCheckInBooking(null);
    setError("");
    setNotice("");
    setCancelTarget(booking);
  }

  function openCheckIn(target: BookingCheckInTarget) {
    setForm(null);
    setCancelTarget(null);
    setError("");
    setNotice("");
    setCheckInBooking(target);
  }

  async function saveBooking(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/bookings", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({
          slug,
          action: form.id ? "update" : "create",
          id: form.id || undefined,
          roomToken: form.roomToken,
          guestName: form.guestName,
          guestPhone: form.guestPhone,
          guestEmail: form.guestEmail,
          checkIn: form.checkIn,
          checkOut: form.checkOut,
          mealPlan: form.mealPlan,
          persons: Number(form.persons),
          extraService: form.extraService,
          idNote: form.idNote,
          advance: Number(form.advance || 0),
        }),
      });
      const data = await safeReadJson<{ booking?: SheetBooking; confirmation?: string }>(response);
      if (!response.ok || !data?.ok || !data.booking) {
        setError(responseError(response, data, "Couldn't save this booking. Please check the details and try again."));
      } else {
        setNotice(
          data.confirmation ||
            (form.id
              ? `${data.booking.roomLabel} booking updated.`
              : `${data.booking.roomLabel} booked for ${data.booking.guestName}.`),
        );
        setForm(null);
        if (!form.id) setConfirmTarget(data.booking);
        setSelectedToken(data.booking.roomToken);
        setSelectedDay(data.booking.checkIn);
        await load();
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
        await load();
      }
    } catch (err) { setError(friendlyFetchError(err)); }
    finally { setBusy(false); }
  }

  async function cancelBooking(reason: string) {
    if (!cancelTarget || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/bookings", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, action: "cancel", id: cancelTarget.id, cancelReason: reason }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) {
        setError(responseError(response, data, "Couldn't cancel this booking right now. Please try again."));
      } else {
        setNotice(`${cancelTarget.roomLabel} booking cancelled.`);
        setForm(null);
        setCancelTarget(null);
        await load();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  if (!sheet && !error) return <div className="min-h-40" />;

  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Reservations"
        title="Room booking"
        detail="Book upcoming rooms, set check-in and check-out dates, and see which rooms are taken on each date."
        actions={
          <button type="button" onClick={() => openCreate()} className="ho-btn">
            Book room
          </button>
        }
      >
        <div className="ho-sheet-toolbar">
          <button type="button" onClick={() => setRangeStart(addDateKey(rangeStart, -7))} className="ho-sheet-tool">
            ← Prev
          </button>
          <button
            type="button"
            onClick={() => {
              setRangeStart(today);
              setSelectedDay(today);
            }}
            className="ho-sheet-tool is-today"
          >
            Today
          </button>
          <button type="button" onClick={() => setRangeStart(addDateKey(rangeStart, 7))} className="ho-sheet-tool">
            Next →
          </button>
          <label className="ho-sheet-jump">
            <span className="ho-sheet-jump-label">Jump</span>
            <span className="ho-sheet-jump-date">
              {selectedDay.slice(8, 10)}-{selectedDay.slice(5, 7)}-{selectedDay.slice(0, 4)}
            </span>
            <input
              type="date"
              value={selectedDay}
              aria-label="Jump to date"
              onClick={(event) => {
                try {
                  event.currentTarget.showPicker();
                } catch {
                  event.currentTarget.focus();
                }
              }}
              onChange={(event) => {
                const next = event.target.value;
                if (!next) return;
                setSelectedDay(next);
                setRangeStart(next);
              }}
            />
          </label>
        </div>
      </HoPageHead>

      {!modalOpen && error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}
      {confirmTarget ? (
        <HotelOwnerBookingConfirmCard slug={slug} hotelName={hotelName} booking={confirmTarget} busy={busy} onConfirm={(b) => void confirmBooking(b)} onDismiss={() => setConfirmTarget(null)} />
      ) : null}

      <HotelOwnerSheetModal
        slug={slug}
        rooms={rooms}
        today={today}
        busy={busy}
        error={error}
        checkInBooking={checkInBooking}
        cancelTarget={cancelTarget}
        form={form}
        onCloseAll={() => { setCheckInBooking(null); setCancelTarget(null); setForm(null); }}
        onCloseCheckIn={() => { setCheckInBooking(null); setError(""); }}
        onCloseCancel={() => { setCancelTarget(null); setError(""); }}
        onCloseForm={() => { setForm(null); setError(""); }}
        onError={setError}
        onCheckInDone={(message) => { setCheckInBooking(null); setError(""); setNotice(message); void load(); }}
        onConfirmCancel={(reason) => void cancelBooking(reason)}
        onChangeForm={setForm}
        onSubmitForm={(event) => void saveBooking(event)}
      />

      {rooms.length === 0 ? (
        <HoEmpty title="No rooms on this property" detail="Add rooms first, then book them here." />
      ) : (
        <HotelOwnerSheetGrid
          rooms={rooms}
          bookings={bookings}
          days={days}
          today={today}
          selectedDay={selectedDay}
          selectedToken={selectedToken}
          onSelect={(room, day) => {
            setSelectedToken(room.roomToken);
            setSelectedDay(day);
            const cell = cellKind(room, bookings, day);
            if (cell.kind === "available" || cell.kind === "checkout") openCreate(room.roomToken, day);
            if (cell.booking) openEdit(cell.booking);
          }}
        />
      )}

      <div className="ho-sheet-subtabs" role="tablist" aria-label="Booking lists">
        <button type="button" role="tab" aria-selected={view === "day"} onClick={() => setView("day")} className={`ho-sheet-subtab ${view === "day" ? "is-active" : ""}`}>
          Day view ({formatSheetDate(selectedDay)})
        </button>
        <button type="button" role="tab" aria-selected={view === "upcoming"} onClick={() => setView("upcoming")} className={`ho-sheet-subtab ${view === "upcoming" ? "is-active" : ""}`}>
          Upcoming ({bookings.filter((b) => b.checkOut > today).length})
        </button>
        <button type="button" role="tab" aria-selected={view === "cancelled"} onClick={() => setView("cancelled")} className={`ho-sheet-subtab ${view === "cancelled" ? "is-active" : ""}`}>
          Cancelled ({(sheet?.cancelled || []).length})
        </button>
      </div>

      {view === "day" ? (
      <HotelOwnerSheetDayList
        selectedDay={selectedDay}
        selectedCell={selectedCell}
        dayRows={dayRows}
        today={today}
        busy={busy}
        onCancelBooking={openCancel}
        onCheckIn={openCheckIn}
      />
      ) : (
      <HotelOwnerBookingLists
        slug={slug} hotelName={hotelName} bookings={bookings} cancelled={sheet?.cancelled || []}
        rooms={rooms} today={today} query={query} busy={busy} mode={view} onQuery={setQuery}
        onEdit={openEdit} onConfirm={(b) => void confirmBooking(b)} onCancel={openCancel}
        onCheckIn={(booking, room) => openCheckIn({ id: booking.id, roomLabel: room.roomLabel, guestName: booking.guestName, guestPhone: booking.guestPhone, guestEmail: booking.guestEmail || "", checkOut: booking.checkOut })}
      />
      )}
    </div>
  );
}
