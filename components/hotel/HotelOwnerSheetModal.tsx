"use client";

import type { FormEvent } from "react";
import { HotelOwnerSheetForm, type SheetFormState } from "@/components/hotel/HotelOwnerSheetForm";
import {
  HotelOwnerBookingCheckIn,
  type BookingCheckInTarget,
} from "@/components/hotel/HotelOwnerBookingCheckIn";
import { HotelOwnerBookingCancel } from "@/components/hotel/HotelOwnerBookingCancel";
import type { SheetBooking, SheetRoom } from "@/components/hotel/HotelOwnerSheetGrid";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";

export function HotelOwnerSheetModal({
  slug,
  rooms,
  today,
  busy,
  error,
  checkInBooking,
  cancelTarget,
  form,
  onCloseAll,
  onCloseCheckIn,
  onCloseCancel,
  onCloseForm,
  onError,
  onCheckInDone,
  onConfirmCancel,
  onChangeForm,
  onSubmitForm,
}: {
  slug: string;
  rooms: SheetRoom[];
  today: string;
  busy: boolean;
  error: string;
  checkInBooking: BookingCheckInTarget | null;
  cancelTarget: SheetBooking | null;
  form: SheetFormState | null;
  onCloseAll: () => void;
  onCloseCheckIn: () => void;
  onCloseCancel: () => void;
  onCloseForm: () => void;
  onError: (message: string) => void;
  onCheckInDone: (message: string) => void;
  onConfirmCancel: (reason: string) => void;
  onChangeForm: (next: SheetFormState) => void;
  onSubmitForm: (event: FormEvent) => void;
}) {
  if (!checkInBooking && !cancelTarget && !form) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1419]/55 p-4"
      onClick={(event) => {
        if (event.target !== event.currentTarget || busy) return;
        onCloseAll();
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
              onCancel={onCloseCheckIn}
              onError={onError}
              onDone={onCheckInDone}
            />
          ) : null}
          {cancelTarget ? (
            <HotelOwnerBookingCancel
              booking={cancelTarget}
              busy={busy}
              onCancel={onCloseCancel}
              onConfirm={onConfirmCancel}
            />
          ) : null}
          {form ? (
            <HotelOwnerSheetForm
              slug={slug}
              form={form}
              rooms={rooms}
              today={today}
              busy={busy}
              onChange={onChangeForm}
              onCancel={onCloseForm}
              onSubmit={onSubmitForm}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
