"use client";

import { useState, type FormEvent } from "react";
import { AuthPasswordField } from "@/components/auth/AuthPasswordField";
import {
  validateForgotEmail,
  validatePasswordReset,
  type ForgotEmailFields,
  type PasswordResetFields,
} from "@/lib/auth-validate";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

export function StaffForgotPassword({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState<"email" | "reset" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [emailErrors, setEmailErrors] = useState<ForgotEmailFields>({});
  const [resetErrors, setResetErrors] = useState<PasswordResetFields>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const checked = validateForgotEmail(email);
    if (!checked.ok) {
      setEmailErrors(checked.fields);
      setError("");
      return;
    }
    setBusy(true);
    setEmailErrors({});
    setError("");
    try {
      const response = await fetch("/api/staff/forgot-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: checked.email, companyWebsite }),
      });
      const data = await safeReadJson<{ fields?: ForgotEmailFields;
        message?: string; }>(response);
      if (!response.ok || !data?.ok) {
        if (data?.fields) setEmailErrors(data.fields);
        else setError(friendlyAppError(data?.error, undefined, "Couldn't send the OTP."));
        return;
      }
      setEmail(checked.email);
      setNotice(data.message || "If that email is registered, an OTP was sent.");
      setStep("reset");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const checked = validatePasswordReset({ email, code, password, confirmPassword });
    if (!checked.ok) {
      setResetErrors(checked.fields);
      setError("");
      return;
    }
    setBusy(true);
    setResetErrors({});
    setError("");
    try {
      const response = await fetch("/api/staff/forgot-password/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: checked.email,
          code: checked.code,
          password: checked.password,
          confirmPassword: checked.password,
        }),
      });
      const data = await safeReadJson<{ fields?: PasswordResetFields; }>(response);
      if (!response.ok || !data?.ok) {
        if (data?.fields) setResetErrors(data.fields);
        else setError(friendlyAppError(data?.error, undefined, "Couldn't update the password."));
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setCode("");
      setStep("done");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  if (step === "done") {
    return (
      <div className="luxe-form">
        <div className="luxe-form-head">
          <p className="luxe-kicker">Account recovery</p>
          <h1>Password updated</h1>
          <p className="luxe-copy">Your new password is active. Sign in to return to your board.</p>
        </div>
        <button type="button" className="luxe-submit" onClick={onBack}>
          Back to sign in
        </button>
      </div>
    );
  }

  if (step === "reset") {
    return (
      <div className="luxe-form">
        <div className="luxe-form-head">
          <p className="luxe-kicker">Account recovery</p>
          <h1>Enter verification code</h1>
          <p className="luxe-copy">{notice} Choose a strong new password below.</p>
        </div>
        <form method="post" action="/login" onSubmit={savePassword} className="luxe-fields" autoComplete="on" noValidate>
          <label className="luxe-field auth-float">
            <span className="luxe-input">
              <input
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                  setResetErrors((current) => ({ ...current, code: undefined }));
                }}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder=" "
                aria-invalid={Boolean(resetErrors.code)}
              />
              <span className="auth-float-label">Enter OTP</span>
            </span>
            {resetErrors.code ? (
              <em className="auth-field-error" role="alert">
                {resetErrors.code}
              </em>
            ) : null}
          </label>
          <AuthPasswordField
            label="New password"
            value={password}
            onChange={(value) => {
              setPassword(value);
              setResetErrors((current) => ({ ...current, password: undefined }));
            }}
            name="new-password"
            autoComplete="new-password"
            minLength={10}
            icon
            error={resetErrors.password}
            errorId="reset-password-error"
          />
          <AuthPasswordField
            label="Confirm password"
            value={confirmPassword}
            onChange={(value) => {
              setConfirmPassword(value);
              setResetErrors((current) => ({ ...current, confirmPassword: undefined }));
            }}
            name="confirm-password"
            autoComplete="new-password"
            minLength={10}
            icon
            error={resetErrors.confirmPassword}
            errorId="reset-confirm-error"
          />
          {error ? <p className="luxe-error">{error}</p> : null}
          <button type="submit" disabled={busy} className="luxe-submit">
            {busy ? "Saving…" : "Save new password"}
          </button>
        </form>
        <p className="luxe-switch">
          <button type="button" className="luxe-text-btn" onClick={onBack}>
            Back to sign in
          </button>
        </p>
      </div>
    );
  }

  return (
    <div className="luxe-form">
      <div className="luxe-form-head">
        <p className="luxe-kicker">Account recovery</p>
        <h1>Reset your password</h1>
        <p className="luxe-copy">Enter your registered staff email and we’ll send a 6-digit verification code.</p>
      </div>
      <form method="post" action="/login" onSubmit={sendCode} className="luxe-fields" autoComplete="on" noValidate>
        <label className="luxe-field auth-float luxe-hp" aria-hidden="true" inert>
          <span className="luxe-input">
            <input
              value={companyWebsite}
              onChange={(event) => setCompanyWebsite(event.target.value)}
              type="text"
              name="companyWebsite"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              placeholder=" "
            />
            <span className="auth-float-label">Company website</span>
          </span>
        </label>
        <label className="luxe-field auth-float">
          <span className="luxe-input">
            <svg className="luxe-field-icon" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="6" width="18" height="13" rx="2" />
              <path d="M4 8l8 6 8-6" />
            </svg>
            <input
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setEmailErrors({});
              }}
              type="email"
              name="email"
              autoComplete="username"
              required
              maxLength={120}
              spellCheck={false}
              placeholder=" "
              aria-invalid={Boolean(emailErrors.email)}
            />
            <span className="auth-float-label">Email / ID</span>
          </span>
          {emailErrors.email ? (
            <em className="auth-field-error" role="alert">
              {emailErrors.email}
            </em>
          ) : null}
        </label>
        {error ? <p className="luxe-error">{error}</p> : null}
        <button type="submit" disabled={busy} className="luxe-submit">
          {busy ? "Sending…" : "Send verification code"}
        </button>
      </form>
      <p className="luxe-switch">
        <button type="button" className="luxe-text-btn" onClick={onBack}>
          Back to sign in
        </button>
      </p>
    </div>
  );
}
