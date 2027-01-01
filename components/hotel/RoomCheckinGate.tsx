"use client";

import type { FormEvent } from "react";
import Link from "next/link";
import type { StayPhase } from "@/lib/hotel-stay";
import { buildWhatsAppUrl } from "@/lib/hotel-whatsapp";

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

function receptionDigits(raw?: string) {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits : "";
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
    const digits = receptionDigits(reception);
    const waHref = digits
      ? buildWhatsAppUrl(
          digits,
          `Hello ${hotelName || "Reception"}, I recently checked out and need quick assistance (bill copy / lost item / booking).`,
        )
      : "";
    return (
      <section
        className="hr-sans hr-gate-card"
        role="status"
        aria-live="polite"
        data-testid="checked-out-card"
      >
        <div className="hr-gate-icon-wrap" aria-hidden="true">
          <svg className="hr-gate-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
        <p className="hr-gate-pill">Checked out</p>
        <h2 className="hr-gate-title">Thank you for staying</h2>
        <p className="hr-gate-lead">
          Your stay at <span className="hr-gate-help-strong">{hotelName || "our hotel"}</span> has ended and room QR access is securely closed.
        </p>

        <ul className="hr-gate-lock-list">
          <li className="hr-gate-lock-item">
            <span className="hr-gate-lock-left"><LockDotIcon /><span>Wi‑Fi credentials</span></span>
            <span className="hr-gate-lock-tag">Locked</span>
          </li>
          <li className="hr-gate-lock-item">
            <span className="hr-gate-lock-left"><LockDotIcon /><span>Room service &amp; dining</span></span>
            <span className="hr-gate-lock-tag">Closed</span>
          </li>
          <li className="hr-gate-lock-item">
            <span className="hr-gate-lock-left"><LockDotIcon /><span>Housekeeping requests</span></span>
            <span className="hr-gate-lock-tag">Closed</span>
          </li>
        </ul>

        {digits ? (
          <div className="hr-gate-actions">
            <a href={`tel:${digits}`} className="hr-gate-btn">Call Reception</a>
            <a href={waHref} target="_blank" rel="noreferrer" className="hr-gate-btn hr-gate-btn-wa">WhatsApp Help</a>
          </div>
        ) : null}

        <Link href="/" className="hr-gate-btn-primary">
          Visit hotel website
        </Link>

        <div className="hr-gate-divider" aria-hidden="true" />
        <p className="hr-gate-help">
          Need your bill PDF or left an item behind? Contact{" "}
          <span className="hr-gate-help-strong">{reception || "Reception"}</span>.
        </p>
        <p className="hr-gate-farewell">
          Safe travels — we look forward to welcoming you back soon.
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
