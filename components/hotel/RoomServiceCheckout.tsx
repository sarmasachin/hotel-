"use client";

import { formatHotelRupee, type DemoHotel } from "@/lib/demo-hotel";
import type { HotelCartLine } from "@/lib/hotel-cart";
import { QtyControl } from "@/components/hotel/RoomServiceQty";

export function RoomServiceCheckout({
  hotel,
  lines,
  total,
  note,
  error,
  otpStep,
  otpCode,
  otpHint,
  demoCode,
  otpBusy,
  placing,
  onBack,
  onNote,
  onChange,
  onOtpCode,
  onSendOtp,
  onPlaceOrder,
}: {
  hotel: DemoHotel;
  lines: HotelCartLine[];
  total: number;
  note: string;
  error: string;
  otpStep: boolean;
  otpCode: string;
  otpHint: string;
  demoCode: string;
  otpBusy: boolean;
  placing: boolean;
  onBack: () => void;
  onNote: (value: string) => void;
  onChange: (id: string, next: number) => void;
  onOtpCode: (value: string) => void;
  onSendOtp: () => void;
  onPlaceOrder: () => void;
}) {
  return (
    <div className="mt-5 pb-8" style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}>
      <button
        type="button"
        onClick={onBack}
        className="text-sm font-semibold text-[#c4a574] underline underline-offset-4"
      >
        ← Menu
      </button>
      <p
        className="mt-4 text-xl font-medium tracking-tight text-[#f4efe6]"
        style={{ fontFamily: "var(--font-hotel-display), serif" }}
      >
        Your order
      </p>
      <p className="mt-1 text-sm font-medium text-white/90">To {hotel.roomLabel} · charge to room</p>
      <ul className="mt-5 space-y-3">
        {lines.map((line) => (
          <li key={line.item.id} className="flex items-center justify-between gap-3 text-sm">
            <div className="min-w-0">
              <p className="font-bold text-white">{line.item.name}</p>
              <p className="font-semibold text-white/90">{formatHotelRupee(line.item.price)}</p>
            </div>
            <QtyControl
              count={line.count}
              onAdd={() => onChange(line.item.id, line.count + 1)}
              onRemove={() => onChange(line.item.id, line.count - 1)}
            />
          </li>
        ))}
      </ul>
      <p className="mt-4 flex justify-between text-base font-bold text-white">
        <span>Total</span>
        <span>{formatHotelRupee(total)}</span>
      </p>
      <div className="mt-6 rounded-3xl border border-white/30 bg-black/50 px-4 py-4">
        <p className="text-sm font-bold text-white">Guest on this room</p>
        <p className="mt-2 text-xl font-bold text-white">{hotel.guestName}</p>
        <p className="mt-2 text-base font-semibold text-white">{hotel.guestPhone}</p>
        {hotel.guestEmail ? <p className="mt-1 text-base font-semibold text-white">{hotel.guestEmail}</p> : null}
      </div>
      <label className="mt-4 block text-sm font-bold text-white">
        Note
        <input
          value={note}
          onChange={(event) => onNote(event.target.value)}
          maxLength={120}
          placeholder="Less spicy, no onion"
          className="mt-1 h-11 w-full rounded-xl border border-white/40 bg-black/40 px-3 text-base font-semibold text-white placeholder:text-white/50"
        />
      </label>
      {otpStep ? (
        <div className="mt-5 rounded-3xl border border-white/30 bg-black/50 px-4 py-4">
          <p className="text-sm font-bold text-white">Confirm with OTP</p>
          <p className="mt-2 text-sm text-[#d8d0c4]">{otpHint}</p>
          {demoCode ? (
            <p className="mt-2 text-sm text-[#c4a574]">Demo OTP (no Gmail env): {demoCode}</p>
          ) : null}
          <label className="mt-3 block text-sm font-bold text-white">
            Enter OTP
            <input
              value={otpCode}
              onChange={(event) => onOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit code"
              className="mt-1 h-11 w-full rounded-xl border border-white/40 bg-black/40 px-3 text-base font-semibold tracking-widest text-white placeholder:text-white/40"
            />
          </label>
        </div>
      ) : null}
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      {!otpStep ? (
        <button
          type="button"
          onClick={onSendOtp}
          disabled={otpBusy || placing}
          className="mt-6 h-12 w-full rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510] disabled:opacity-60"
        >
          {otpBusy ? "Sending OTP…" : `Send OTP · ${formatHotelRupee(total)}`}
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={onPlaceOrder}
            disabled={placing || otpCode.length !== 6}
            className="mt-6 h-12 w-full rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510] disabled:opacity-60"
          >
            {placing ? "Placing…" : `Confirm order · ${formatHotelRupee(total)}`}
          </button>
          <button
            type="button"
            onClick={onSendOtp}
            disabled={otpBusy || placing}
            className="mt-3 w-full text-sm font-semibold text-[#c4a574] underline underline-offset-4 disabled:opacity-60"
          >
            Resend OTP
          </button>
        </>
      )}
    </div>
  );
}
