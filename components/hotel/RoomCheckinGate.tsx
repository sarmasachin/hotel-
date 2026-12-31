"use client";

import type { FormEvent } from "react";
import type { StayPhase } from "@/lib/hotel-stay";

function LockDotIcon() {
  return (
    <svg
      className="hr-gate-lock-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function RoomCheckinGate({
  stayPhase,
  hotelName,
  reception,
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
  hotelName?: string;
  reception?: string;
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
      <section
        className="hr-sans hr-gate-card"
        role="status"
        aria-live="polite"
        data-testid="checked-out-card"
      >
        <div className="hr-gate-icon-wrap" aria-hidden="true">
          <svg
            className="hr-gate-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
        <p className="hr-gate-pill">Checked out</p>
        <h2 className="hr-gate-title">You are checked out</h2>
        <p className="hr-gate-lead">
          Thank you for staying with{" "}
          <span className="hr-gate-help-strong">{hotelName || "us"}</span>. Your stay has
          ended, so room access is now locked.
        </p>
        <ul className="hr-gate-lock-list">
          <li className="hr-gate-lock-item">
            <LockDotIcon />
            <span>Wi‑Fi access is locked</span>
          </li>
          <li className="hr-gate-lock-item">
            <LockDotIcon />
            <span>Room service &amp; food ordering are closed</span>
          </li>
          <li className="hr-gate-lock-item">
            <LockDotIcon />
            <span>Housekeeping &amp; room requests are closed</span>
          </li>
        </ul>
        <div className="hr-gate-divider" aria-hidden="true" />
        <p className="hr-gate-help">
          Need a copy of your bill, forgot an item, or need help? Please contact{" "}
          <span className="hr-gate-help-strong">{reception || "Reception"}</span>.
        </p>
        <p className="hr-gate-farewell">
          Safe travels — we hope to welcome you again soon.
        </p>
      </section>
    );
  }

  if (stayPhase === "not_started") {
    return (
      <section
        className="hr-sans hr-gate-card hr-gate-card-wait"
        role="status"
        aria-live="polite"
      >
        <div className="hr-gate-icon-wrap hr-gate-icon-wait" aria-hidden="true">
          <svg
            className="hr-gate-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        </div>
        <p className="hr-gate-pill hr-gate-pill-wait">Check-in pending</p>
        <h2 className="hr-gate-title">Check-in not open yet</h2>
        <p className="hr-gate-lead">
          Your room services, Wi‑Fi, and ordering will unlock once your stay begins.
        </p>
        <div className="hr-gate-divider" aria-hidden="true" />
        <p className="hr-gate-help">
          Arrived early? Please contact{" "}
          <span className="hr-gate-help-strong">{reception || "Reception"}</span>.
        </p>
      </section>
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
    <div className="hr-sans mt-6 rounded-3xl border border-[#f4efe6]/25 bg-black/40 px-5 py-5">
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
