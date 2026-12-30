"use client";

import { useState, type FormEvent } from "react";
import type { SheetBooking } from "@/components/hotel/HotelOwnerSheetGrid";

export function HotelOwnerBookingCancel({
  booking,
  busy,
  onCancel,
  onConfirm,
}: {
  booking: SheetBooking;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    onConfirm(reason.trim());
  }

  return (
    <form onSubmit={submit} className="ho-card p-5">
      <h3 className="text-lg font-semibold tracking-tight">Cancel booking</h3>
      <p className="mt-1 text-sm text-[#8b93a7]">
        {booking.roomLabel} · {booking.guestName}. Save a reason before this booking is cancelled.
      </p>
      <label className="mt-4 block text-xs font-medium text-[#5d6578]">
        Cancel reason
        <input
          required
          minLength={3}
          maxLength={120}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Guest changed dates, duplicate booking…"
          className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="ho-btn-danger">
          {busy ? "Cancelling…" : "Confirm cancel"}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="ho-btn-ghost">
          Keep booking
        </button>
      </div>
    </form>
  );
}
