"use client";

import { useState, type FormEvent } from "react";
import { formatSheetDate } from "@/lib/hotel-booking-dates";
import { formatHotelBookingSource } from "@/lib/hotel-booking-options";
import { readBrowserCookie } from "@/components/hotel/FrontDeskBoardParts";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

export type FrontDeskArrival = {
  bookingId: string;
  roomToken: string;
  roomLabel: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  checkIn: string;
  checkOut: string;
  persons: number;
  bookingSource?: "direct" | "travel_agent";
  agentName?: string;
  manualRate?: number;
  canCheckIn: boolean;
  blockReason: string;
};

export type FrontDeskDeparture = {
  roomToken: string;
  roomLabel: string;
  guestNameMasked: string;
  checkOutAt: string;
};

export type FrontDeskTodayPayload = {
  today: string;
  arrivals: FrontDeskArrival[];
  departures: FrontDeskDeparture[];
  stats?: import("@/lib/front-desk-stats-types").FrontDeskStatsData | null;
};

export function FrontDeskToday({
  slug,
  desk,
  busy,
  onCheckedIn,
  onError,
}: {
  slug: string;
  desk: FrontDeskTodayPayload | null;
  busy: boolean;
  onCheckedIn: (roomLabel: string) => void;
  onError: (message: string) => void;
}) {
  const [openId, setOpenId] = useState("");
  const [saving, setSaving] = useState(false);
  const arrival = desk?.arrivals.find((entry) => entry.bookingId === openId) || null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!arrival || busy || saving) return;
    const data = new FormData(event.currentTarget);
    setSaving(true);
    try {
      const response = await fetch("/api/front-desk/bookings", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({
          slug,
          id: arrival.bookingId,
          guestName: String(data.get("name") || ""),
          guestPhone: String(data.get("phone") || ""),
          guestEmail: String(data.get("email") || ""),
          guestAge: Number(data.get("age") || 0),
          guestKind: String(data.get("kind") || "adult"),
        }),
      });
      const payload = await safeReadJson<{ roomLabel?: string }>(response);
      if (!response.ok || !payload?.ok) {
        onError(friendlyAppError(payload?.error, undefined, "Couldn't check in this booking."));
      } else {
        setOpenId("");
        onCheckedIn(payload.roomLabel || arrival.roomLabel);
      }
    } catch (err) {
      onError(friendlyFetchError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fd-today">
      <section className="fd-card px-5 py-5">
        <h2>Today’s arrivals</h2>
        {!desk || desk.arrivals.length === 0 ? (
          <p className="fd-copy">No booking is due to arrive today.</p>
        ) : (
          <ul className="fd-today-list">
            {desk.arrivals.map((entry) => (
              <li key={entry.bookingId}>
                <div>
                  <p className="font-semibold">{entry.roomLabel}</p>
                  <p className="fd-copy">{entry.guestName}</p>
                  <p className="fd-meta">
                    {formatHotelBookingSource(entry.bookingSource, entry.agentName)} · {formatSheetDate(entry.checkIn)} to {formatSheetDate(entry.checkOut)} · {entry.persons} guest
                    {entry.persons === 1 ? "" : "s"}
                    {entry.manualRate ? ` · ₹${entry.manualRate}/night` : ""}
                  </p>
                  {entry.blockReason ? <p className="fd-meta">{entry.blockReason}</p> : null}
                </div>
                <button
                  type="button"
                  disabled={!entry.canCheckIn || busy || saving}
                  onClick={() => setOpenId(entry.bookingId)}
                  className="fd-btn"
                >
                  Check in
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {arrival ? (
        <form className="fd-card mt-4 px-5 py-5" onSubmit={(event) => void submit(event)}>
          <h2>Check in {arrival.roomLabel}</h2>
          <p className="fd-copy">
            Confirm the guest before check-in. Booking does not check the room in automatically.
            {arrival.bookingSource ? ` · ${formatHotelBookingSource(arrival.bookingSource, arrival.agentName)}` : ""}
            {arrival.manualRate ? ` · Rate ₹${arrival.manualRate}/night` : ""}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="fd-field">
              Guest name
              <input name="name" required minLength={2} defaultValue={arrival.guestName} />
            </label>
            <label className="fd-field">
              Mobile
              <input name="phone" required inputMode="numeric" pattern="[6-9][0-9]{9}" defaultValue={arrival.guestPhone} />
            </label>
            <label className="fd-field sm:col-span-2">
              Guest email
              <input name="email" type="email" required defaultValue={arrival.guestEmail} />
            </label>
            <label className="fd-field">
              Age
              <input name="age" type="number" required min={0} max={120} defaultValue={30} />
            </label>
            <label className="fd-field">
              Adult or child
              <select name="kind" defaultValue="adult">
                <option value="adult">Adult</option>
                <option value="child">Child</option>
              </select>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={busy || saving} className="fd-btn">
              {saving ? "Checking in…" : "Confirm check-in"}
            </button>
            <button type="button" disabled={saving} onClick={() => setOpenId("")} className="fd-btn-ghost">
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <section className="fd-card mt-4 px-5 py-5">
        <h2>Today’s departures</h2>
        {!desk || desk.departures.length === 0 ? (
          <p className="fd-copy">No occupied room is due to check out today.</p>
        ) : (
          <ul className="fd-today-list">
            {desk.departures.map((entry) => (
              <li key={entry.roomToken}>
                <div>
                  <p className="font-semibold">{entry.roomLabel}</p>
                  <p className="fd-copy">{entry.guestNameMasked}</p>
                  <p className="fd-meta">Checkout due today</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
