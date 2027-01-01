"use client";

import type { FormEvent } from "react";
import { formatSheetDate, nightsBetween } from "@/lib/hotel-booking-dates";
import {
  hotelBookingSourceOptions,
  hotelMealPlanOptions,
  type HotelBookingSource,
} from "@/lib/hotel-booking-options";
import { HotelOwnerBookingEstimate } from "@/components/hotel/HotelOwnerBookingEstimate";
import type { SheetRoom } from "@/components/hotel/HotelOwnerSheetGrid";

export type SheetFormState = {
  id: string;
  roomToken: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  checkIn: string;
  checkOut: string;
  mealPlan: string;
  persons: string;
  extraService: string;
  idNote: string;
  advance: string;
  bookingSource: HotelBookingSource;
  agentName: string;
  manualRate: string;
};

export function HotelOwnerSheetForm({
  slug,
  form,
  rooms,
  today,
  busy,
  onChange,
  onCancel,
  onSubmit,
}: {
  slug: string;
  form: SheetFormState;
  rooms: SheetRoom[];
  today: string;
  busy: boolean;
  onChange: (next: SheetFormState) => void;
  onCancel: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="ho-card p-5">
      <h3 className="text-lg font-semibold tracking-tight">{form.id ? "Update booking" : "Book a room"}</h3>
      <p className="mt-1 text-sm text-[#8b93a7]">Choose booking type, room, dates, meal plan, and enter the nightly price manually.</p>
      <div className="mt-4">
        <p className="text-xs font-medium text-[#5d6578]">Booking type</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="Booking type">
          {hotelBookingSourceOptions.map((option) => {
            const selected = form.bookingSource === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  onChange({
                    ...form,
                    bookingSource: option.value,
                    agentName: option.value === "travel_agent" ? form.agentName : "",
                  })
                }
                className={`h-11 rounded-xl border px-3 text-sm font-semibold transition ${
                  selected
                    ? "border-[#6d5efc] bg-[#f3efff] text-[#4f46e5]"
                    : "border-[#eceef5] bg-white text-[#5d6578] hover:bg-[#f7f8fc]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {form.bookingSource === "travel_agent" ? (
          <label className="block text-xs font-medium text-[#5d6578] sm:col-span-2">
            Travel agent name
            <input
              required
              minLength={2}
              maxLength={80}
              value={form.agentName}
              placeholder="e.g. MakeMyTrip, Booking.com, Sharma Travels…"
              onChange={(event) => onChange({ ...form, agentName: event.target.value })}
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
            />
          </label>
        ) : null}
        <label className="block text-xs font-medium text-[#5d6578]">
          Room
          <select
            required
            value={form.roomToken}
            onChange={(event) => onChange({ ...form, roomToken: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          >
            {rooms.map((room) => (
              <option key={room.roomToken} value={room.roomToken} disabled={room.roomStatus === "out_of_order" && room.roomToken !== form.roomToken}>
                {room.roomLabel} · {room.roomType}
                {room.roomStatus === "out_of_order" ? " · Out of order" : ""}
                {room.maxGuests ? ` · max ${room.maxGuests}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Guest name
          <input
            required
            minLength={2}
            maxLength={80}
            value={form.guestName}
            onChange={(event) => onChange({ ...form, guestName: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Mobile (optional)
          <input
            value={form.guestPhone}
            onChange={(event) => onChange({ ...form, guestPhone: event.target.value })}
            maxLength={10}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Email (optional)
          <input
            type="email"
            value={form.guestEmail}
            onChange={(event) => onChange({ ...form, guestEmail: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          No. of persons
          <input
            required
            type="number"
            min={1}
            max={2}
            value={form.persons}
            onChange={(event) => onChange({ ...form, persons: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Meal plan
          <select
            required
            value={form.mealPlan}
            onChange={(event) => onChange({ ...form, mealPlan: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          >
            {hotelMealPlanOptions.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          ID note (optional)
          <input
            value={form.idNote}
            maxLength={80}
            placeholder="Aadhaar last 4, passport note…"
            onChange={(event) => onChange({ ...form, idNote: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Price per night (₹)
          <input
            required={!form.id || form.manualRate !== ""}
            type="number"
            min={500}
            max={200000}
            placeholder="Enter price manually"
            value={form.manualRate}
            onChange={(event) => onChange({ ...form, manualRate: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Advance (optional)
          <input
            type="number"
            min={0}
            max={500000}
            value={form.advance}
            onChange={(event) => onChange({ ...form, advance: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Extra service
          <input
            value={form.extraService}
            maxLength={120}
            placeholder="Airport pickup, extra bed…"
            onChange={(event) => onChange({ ...form, extraService: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Check-in
          <input
            required
            type="date"
            min={form.id ? undefined : today}
            value={form.checkIn}
            onChange={(event) => onChange({ ...form, checkIn: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Check-out
          <input
            required
            type="date"
            value={form.checkOut}
            onChange={(event) => onChange({ ...form, checkOut: event.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
      </div>
      <p className="mt-3 text-xs text-[#8b93a7]">
        {nightsBetween(form.checkIn, form.checkOut) || 0} night(s)
        {form.checkIn && form.checkOut ? ` · ${formatSheetDate(form.checkIn)} to ${formatSheetDate(form.checkOut)}` : ""}
      </p>
      <HotelOwnerBookingEstimate
        slug={slug}
        checkIn={form.checkIn}
        checkOut={form.checkOut}
        manualRate={form.manualRate}
        advance={Number(form.advance || 0)}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="ho-btn">
          {busy ? "Saving…" : "Save booking"}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="ho-btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}
