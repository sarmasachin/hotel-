"use client";

import { useState, type FormEvent } from "react";
import { nightsBetween, istDateKey } from "@/lib/hotel-booking-dates";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export type BookingCheckInTarget = {
  id: string;
  roomLabel: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  checkOut: string;
};

export function HotelOwnerBookingCheckIn({
  slug,
  booking,
  busy,
  onCancel,
  onDone,
  onError,
}: {
  slug: string;
  booking: BookingCheckInTarget;
  busy: boolean;
  onCancel: () => void;
  onDone: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [saving, setSaving] = useState(false);
  const nights = Math.max(1, nightsBetween(istDateKey(), booking.checkOut));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || saving) return;
    const data = new FormData(event.currentTarget);
    setSaving(true);
    onError("");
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
          action: "check_in",
          id: booking.id,
          guestName: String(data.get("name") || ""),
          guestPhone: String(data.get("phone") || ""),
          guestEmail: String(data.get("email") || ""),
          guestAge: Number(data.get("age") || 0),
          guestKind: String(data.get("kind") || "adult"),
        }),
      });
      const payload = await safeReadJson<object>(response);
      if (!response.ok || !payload?.ok) {
        onError(responseError(response, payload, "Couldn't check in this booking. Please check the details and try again."));
      } else {
        onDone(`${booking.roomLabel}: checked in from booking. Guest contact saved.`);
      }
    } catch (err) {
      onError(friendlyFetchError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="ho-card p-5">
      <h3 className="text-lg font-semibold tracking-tight">Check in {booking.roomLabel}</h3>
      <p className="mt-1 text-sm text-[#8b93a7]">
        Confirm the guest before check-in. This does not happen automatically. Stay length is {nights} night(s) until the booking check-out.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-[#5d6578]">
          Guest name
          <input name="name" required minLength={2} defaultValue={booking.guestName} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Mobile
          <input name="phone" required defaultValue={booking.guestPhone} placeholder="10-digit mobile" className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578] sm:col-span-2">
          Email
          <input name="email" type="email" required defaultValue={booking.guestEmail} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Age
          <input name="age" type="number" required min={0} max={120} defaultValue={30} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Adult or child
          <select name="kind" defaultValue="adult" className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm">
            <option value="adult">Adult</option>
            <option value="child">Child</option>
          </select>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={busy || saving} className="ho-btn">
          {saving ? "Checking in…" : "Confirm check-in"}
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className="ho-btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}
