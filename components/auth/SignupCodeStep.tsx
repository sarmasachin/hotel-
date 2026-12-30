"use client";

import { useState } from "react";

export function SignupCodeStep({
  email,
  venue,
  demoCode,
  onVerified,
}: {
  email: string;
  venue: "hotel" | "restaurant";
  demoCode?: string;
  onVerified: (data: Record<string, unknown>) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code.");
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
        setError(data.error || "Could not verify that code.");
        return;
      }
      onVerified(data);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="auth-form" noValidate>
      <div className="auth-form-head">
        <p className="auth-form-kicker">{venue === "hotel" ? "Hotel owner" : "Restaurant owner"}</p>
        <h1>Check your email</h1>
        <p className="auth-copy">Enter the 6-digit code sent to {email}. The account is created after this step.</p>
        {demoCode ? <p className="auth-copy">Local code: {demoCode}</p> : null}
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
          <span className="auth-float-label">Email code</span>
        </span>
      </label>
      <div className="auth-form-foot">
        {error ? <p className="auth-error">{error}</p> : null}
        <button type="submit" disabled={busy} className="auth-submit">
          {busy ? "Checking…" : "Verify email"}
        </button>
      </div>
    </form>
  );
}
