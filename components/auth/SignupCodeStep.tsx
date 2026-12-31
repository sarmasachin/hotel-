"use client";

import { useState } from "react";
import { friendlyFetchError } from "@/lib/app-error";

export function SignupCodeStep({
  email,
  venue,
  onVerified,
}: {
  email: string;
  venue: "hotel" | "restaurant";
  onVerified: (data: Record<string, unknown>) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit OTP.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/${venue}/signup/verify`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: code.trim() }),
      });
      const data = (await response.json()) as Record<string, unknown> & { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error || "Could not verify that OTP.");
        return;
      }
      onVerified(data);
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="auth-form" noValidate>
      <div className="auth-form-head">
        <p className="auth-form-kicker">{venue === "hotel" ? "Hotel owner" : "Restaurant owner"}</p>
        <h1>Check your email</h1>
        <p className="auth-copy">Enter the OTP sent to {email}. The account is created after this step.</p>
      </div>
      <label className="auth-field auth-float">
        <span className="auth-float-box">
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder=" "
            aria-invalid={Boolean(error)}
          />
          <span className="auth-float-label">Enter OTP</span>
        </span>
      </label>
      <div className="auth-form-foot">
        {error ? <p className="auth-error">{error}</p> : null}
        <button type="submit" disabled={busy} className="auth-submit">
          {busy ? "Checking…" : "Verify OTP"}
        </button>
      </div>
    </form>
  );
}
