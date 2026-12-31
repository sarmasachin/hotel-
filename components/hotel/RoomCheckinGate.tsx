"use client";

import type { FormEvent } from "react";
import type { StayPhase } from "@/lib/hotel-stay";

export function RoomCheckinGate({
  stayPhase,
  contact,
  otpBusy,
  otpError,
  onContact,
  onSendOtp,
  /* --- OTP props (commented out — restore when enabling OTP later) ---
  otpOpen,
  otpCode,
  otpHint,
  demoCode,
  onConfirmOtp,
  onOtpCode,
  onChangeContact,
  --- End OTP props --- */
}: {
  stayPhase: StayPhase;
  contact: string;
  otpBusy: boolean;
  otpError: string;
  onContact: (value: string) => void;
  onSendOtp: () => void;
  /* --- OTP prop types (commented out — restore when enabling OTP later) ---
  otpOpen: boolean;
  otpCode: string;
  otpHint: string;
  demoCode: string;
  onConfirmOtp: () => void;
  onOtpCode: (value: string) => void;
  onChangeContact: () => void;
  --- End OTP prop types --- */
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
          stays the same — the next guest unlocks with their own check-in verification.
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

  function handleSendSubmit(event: FormEvent) {
    event.preventDefault();
    onSendOtp();
  }

  /* --- OTP submit handler (commented out — restore when enabling OTP later) ---
  function handleConfirmSubmit(event: FormEvent) {
    event.preventDefault();
    onConfirmOtp();
  }
  --- End OTP submit handler --- */

  return (
    <div
      className="mt-6 rounded-3xl border border-[#f4efe6]/25 bg-black/40 px-5 py-5"
      style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}
    >
      <p className="text-sm leading-6 text-[#d8d0c4]">
        Name, Wi‑Fi, and room services stay hidden until you verify. Enter the email or mobile
        number from your booking to continue.
      </p>
      <form onSubmit={handleSendSubmit} className="mt-5" noValidate>
        <label className="block text-sm font-semibold text-[#f4efe6]">
          Email or mobile number
          <input
            type="text"
            value={contact}
            onChange={(event) => onContact(event.target.value)}
            autoComplete="email"
            placeholder="name@example.com or 9876543210"
            disabled={otpBusy}
            className="mt-1 h-11 w-full rounded-xl border border-white/40 bg-black/40 px-3 text-base font-medium text-white placeholder:text-white/40 disabled:opacity-60"
          />
        </label>
        <button
          type="submit"
          disabled={otpBusy || !contact.trim()}
          className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510] disabled:opacity-60"
        >
          {otpBusy ? "Verifying…" : "Verify"}
        </button>
      </form>
      {/* --- OTP step UI (commented out — restore when enabling OTP later) ---
      {otpOpen ? (
        <form onSubmit={handleConfirmSubmit} className="mt-5" noValidate>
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
            type="submit"
            disabled={otpBusy || otpCode.length !== 6}
            className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510] disabled:opacity-60"
          >
            {otpBusy ? "Checking…" : "Confirm"}
          </button>
          <div className="mt-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onChangeContact}
              disabled={otpBusy}
              className="text-sm font-semibold text-[#d8d0c4] underline underline-offset-4 disabled:opacity-60"
            >
              Change email/mobile
            </button>
            <button
              type="button"
              onClick={onSendOtp}
              disabled={otpBusy}
              className="text-sm font-semibold text-[#c4a574] underline underline-offset-4 disabled:opacity-60"
            >
              Resend code
            </button>
          </div>
        </form>
      ) : null}
      --- End OTP step UI --- */}
      {otpError ? <p className="mt-3 text-sm text-red-300">{otpError}</p> : null}
    </div>
  );
}
