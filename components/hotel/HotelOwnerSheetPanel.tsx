"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { addDateKey, formatSheetDate, istDateKey } from "@/lib/hotel-booking-dates";
import { formatHotelMealPlan } from "@/lib/hotel-booking-options";
import {
  cellKind,
  HotelOwnerSheetGrid,
  type SheetBooking,
  type SheetRoom,
} from "@/components/hotel/HotelOwnerSheetGrid";
import { HotelOwnerSheetForm, type SheetFormState } from "@/components/hotel/HotelOwnerSheetForm";
import { HotelOwnerBookingCheckIn, type BookingCheckInTarget } from "@/components/hotel/HotelOwnerBookingCheckIn";
import { HotelOwnerBookingLists } from "@/components/hotel/HotelOwnerBookingLists";
import { HotelOwnerBookingCancel } from "@/components/hotel/HotelOwnerBookingCancel";
import { HoEmpty, HoNotice, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";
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

export function HotelOwnerSheetPanel({ slug }: { slug: string }) {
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
            Previous
          </button>
          <button
            type="button"
            onClick={() => {
              setRangeStart(today);
              setSelectedDay(today);
            }}
            className="ho-sheet-tool"
          >
            Today
          </button>
          <button type="button" onClick={() => setRangeStart(addDateKey(rangeStart, 7))} className="ho-sheet-tool">
            Next
          </button>
          <label className="ho-sheet-jump">
            <span>Jump to date</span>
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

      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1419]/55 p-4"
          onClick={(event) => {
            if (event.target !== event.currentTarget || busy) return;
            setCheckInBooking(null);
            setCancelTarget(null);
            setForm(null);
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-[20px] shadow-2xl">
            <div className="space-y-3">
              {error ? <HoNotice tone="error">{error}</HoNotice> : null}
              {checkInBooking ? (
                <HotelOwnerBookingCheckIn
                  slug={slug}
                  booking={checkInBooking}
                  busy={busy}
                  onCancel={() => {
                    setCheckInBooking(null);
                    setError("");
                  }}
                  onError={(message) => setError(message)}
                  onDone={(message) => {
                    setCheckInBooking(null);
                    setError("");
                    setNotice(message);
                    void load();
                  }}
                />
              ) : null}

              {cancelTarget ? (
                <HotelOwnerBookingCancel
                  booking={cancelTarget}
                  busy={busy}
                  onCancel={() => {
                    setCancelTarget(null);
                    setError("");
                  }}
                  onConfirm={(reason) => void cancelBooking(reason)}
                />
              ) : null}

              {form ? (
                <HotelOwnerSheetForm
                  form={form}
                  rooms={rooms}
                  today={today}
                  busy={busy}
                  onChange={setForm}
                  onCancel={() => {
                    setForm(null);
                    setError("");
                  }}
                  onSubmit={(event) => void saveBooking(event)}
                />
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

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

      <section className="ho-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">{formatSheetDate(selectedDay)}</h3>
            <p className="mt-1 text-sm text-[#8b93a7]">Rooms booked or occupied on this date.</p>
          </div>
          {selectedCell?.booking ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setForm(null);
                setCheckInBooking(null);
                setError("");
                setNotice("");
                setCancelTarget(selectedCell.booking!);
              }}
              className="ho-btn-danger"
            >
              Cancel booking
            </button>
          ) : null}
        </div>
        <ul className="mt-4 space-y-3">
          {dayRows.map(({ room, cell }) => (
            <li key={room.roomToken} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eceef5] px-4 py-3">
              <div>
                <p className="font-semibold">{room.roomLabel}</p>
                <p className="mt-1 text-sm text-[#8b93a7]">
                  {cell.kind === "booked" && cell.booking
                    ? `${cell.booking.guestName} · ${formatSheetDate(cell.booking.checkIn)} to ${formatSheetDate(cell.booking.checkOut)} · ${cell.booking.persons || 1} person(s) · ${formatHotelMealPlan(cell.booking.mealPlan)}${cell.booking.idNote ? ` · ${cell.booking.idNote}` : ""}${cell.booking.advance ? ` · Advance ₹${cell.booking.advance}` : ""}${cell.booking.extraService ? ` · ${cell.booking.extraService}` : ""}`
                    : cell.kind === "occupied"
                      ? `Current stay · ${formatSheetDate(room.stayCheckIn)} to ${formatSheetDate(room.stayCheckOut)}`
                      : cell.kind === "blocked"
                        ? "Out of order"
                        : cell.kind === "checkout"
                        ? "Checkout day · free for a new booking"
                        : "Available"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <HoPill tone={cell.kind === "booked" ? "brand" : cell.kind === "occupied" ? "info" : cell.kind === "checkout" ? "warn" : "ok"}>
                  {cell.kind === "booked" ? "Booked" : cell.kind === "occupied" ? "Occupied" : cell.kind === "blocked" ? "OOO" : cell.kind === "checkout" ? "Checkout" : "Available"}
                </HoPill>
                {cell.booking && cell.booking.checkIn <= today && cell.booking.checkOut > today && room.stayPhase !== "active" ? (
                  (room.housekeeping || "ready") === "ready" ? (
                    <button
                      type="button"
                      className="ho-btn"
                      onClick={() => {
                        setForm(null);
                        setCancelTarget(null);
                        setError("");
                        setNotice("");
                        setCheckInBooking({
                          id: cell.booking!.id,
                          roomLabel: room.roomLabel,
                          guestName: cell.booking!.guestName,
                          guestPhone: cell.booking!.guestPhone,
                          guestEmail: cell.booking!.guestEmail || "",
                          checkOut: cell.booking!.checkOut,
                        });
                      }}
                    >
                      Check in
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-[#c48412]">Ready housekeeping before check-in</span>
                  )
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <HotelOwnerBookingLists
        bookings={bookings}
        cancelled={sheet?.cancelled || []}
        rooms={rooms}
        today={today}
        query={query}
        onQuery={setQuery}
        onEdit={openEdit}
        onCancel={(booking) => {
          setForm(null);
          setCheckInBooking(null);
          setError("");
          setNotice("");
          setCancelTarget(booking);
        }}
        onCheckIn={(booking, room) => {
          setForm(null);
          setCancelTarget(null);
          setError("");
          setNotice("");
          setCheckInBooking({
            id: booking.id,
            roomLabel: room.roomLabel,
            guestName: booking.guestName,
            guestPhone: booking.guestPhone,
            guestEmail: booking.guestEmail || "",
            checkOut: booking.checkOut,
          });
        }}
      />
    </div>
  );
}
