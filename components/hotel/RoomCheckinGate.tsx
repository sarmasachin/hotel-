"use client";

import type { DemoHotelPublic } from "@/lib/demo-hotel";
import type { StayPhase } from "@/lib/hotel-stay";

export function RoomCheckinGate({
  hotel,
  stayPhase,
  otpOpen,
  otpCode,
  otpHint,
  demoCode,
  otpBusy,
  otpError,
  onSendOtp,
  onConfirmOtp,
  onOtpCode,
}: {
  hotel: DemoHotelPublic;
  stayPhase: StayPhase;
  otpOpen: boolean;
  otpCode: string;
  otpHint: string;
  demoCode: string;
  otpBusy: boolean;
  otpError: string;
  onSendOtp: () => void;
  onConfirmOtp: () => void;
  onOtpCode: (value: string) => void;
}) {
  if (stayPhase === "checked_out") {
    return (
      <div
        className="mt-6 rounded-3xl border border-[#f4efe6]/25 bg-black/40 px-5 py-5"
        style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}
      >
        <p className="text-sm font-semibold text-[#f4efe6]">Stay ended</p>
        <p className="mt-2 text-sm leading-6 text-[#d8d0c4]">
          Checkout is done for this booking. Name, Wi‑Fi, and room service stay locked. The door QR
          stays the same — the next guest unlocks with their own check-in OTP.
        </p>
      </div>
    );
  }

  if (stayPhase === "not_started") {
    return (
      <div
        className="mt-6 rounded-3xl border border-[#f4efe6]/25 bg-black/40 px-5 py-5"
        style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}
      >
        <p className="text-sm font-semibold text-[#f4efe6]">Check-in not open</p>
        <p className="mt-2 text-sm leading-6 text-[#d8d0c4]">
          Verify check-in opens at your booking time. Details stay hidden until then.
        </p>
      </div>
    );
  }

  return (
    <div
      className="mt-6 rounded-3xl border border-[#f4efe6]/25 bg-black/40 px-5 py-5"
      style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}
    >
      <p className="text-sm leading-6 text-[#d8d0c4]">
        Name, Wi‑Fi, and room services stay hidden until you verify. We send a code to the Gmail on
        this booking.
      </p>
      {!otpOpen ? (
        <button
          type="button"
          onClick={onSendOtp}
          disabled={otpBusy}
          className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510] disabled:opacity-60"
        >
          {otpBusy ? "Sending…" : "Verify check-in"}
        </button>
      ) : (
        <div className="mt-5">
          <p className="text-sm text-[#d8d0c4]">{otpHint}</p>
          {demoCode ? (
            <p className="mt-2 text-sm text-[#c4a574]">Demo OTP (no Gmail env): {demoCode}</p>
          ) : null}
          <label className="mt-4 block text-sm font-semibold text-[#f4efe6]">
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
          <button
            type="button"
            onClick={onConfirmOtp}
            disabled={otpBusy || otpCode.length !== 6}
            className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510] disabled:opacity-60"
          >
            {otpBusy ? "Checking…" : "Confirm"}
          </button>
          <button
            type="button"
            onClick={onSendOtp}
            disabled={otpBusy}
            className="mt-3 w-full text-sm font-semibold text-[#c4a574] underline underline-offset-4 disabled:opacity-60"
          >
            Resend code
          </button>
        </div>
      )}
      {otpError ? <p className="mt-3 text-sm text-red-300">{otpError}</p> : null}
      <p className="mt-3 text-xs text-[#8a8278]">Booking mail: {hotel.guestEmailMasked}</p>
    </div>
  );
}
