"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loadLandingSession } from "@/components/landing/landing-session";
import { safeStaffNextPath } from "@/lib/staff-route-access";
import { AuthPasswordField } from "@/components/auth/AuthPasswordField";
import { StaffForgotPassword } from "@/components/staff/StaffForgotPassword";
import { validateLogin, type LoginFields } from "@/lib/auth-validate";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type VenueTab = "restaurant" | "hotel";

export function StaffLogin({
  defaultSlug = "annapurna",
  defaultVenue = "restaurant",
  venue,
  nextPath,
  onVenueChange,
}: {
  defaultSlug?: string;
  defaultVenue?: VenueTab;
  venue?: VenueTab;
  nextPath?: string;
  onVenueChange?: (venue: VenueTab) => void;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginFields>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [localVenue, setLocalVenue] = useState<VenueTab>(defaultVenue);
  const [forgot, setForgot] = useState(false);
  const venueTab = venue || localVenue;

  function setVenueTab(next: VenueTab) {
    setLocalVenue(next);
    onVenueChange?.(next);
  }

  function clearField(field: keyof LoginFields) {
    setErrors((current) => {
      if (!current[field]) return current;
      const copy = { ...current };
      delete copy[field];
      return copy;
    });
  }

  function showClientErrors() {
    const checked = validateLogin(email, password);
    if (checked.ok) {
      setErrors({});
      return checked;
    }
    setErrors(checked.fields);
    setError("");
    return checked;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const checked = showClientErrors();
    if (!checked.ok) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/staff/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: checked.email, password: checked.password }),
      });
      const data = await safeReadJson<{ fields?: LoginFields;
        user?: {
          slug: string;
          role: "kitchen" | "reception" | "waiter" | "owner" | "housekeeping";
          venue?: "restaurant" | "hotel";
        };
      }>(response);
      if (!response.ok || !data?.ok || !data.user) {
        if (data?.fields) setErrors(data.fields);
        else setError(friendlyAppError(data?.error, undefined, "Couldn't sign in."));
        setBusy(false);
        return;
      }
      const venue = data.user.venue || "restaurant";
      const sessionUser = await loadLandingSession(true);
      const targetUser = sessionUser
        ? { ...sessionUser, slug: sessionUser.slug || defaultSlug, venue: sessionUser.venue || venue }
        : { role: data.user.role, slug: data.user.slug || defaultSlug, venue };
      router.replace(safeStaffNextPath(nextPath, targetUser));
    } catch (err) {
      setError(friendlyFetchError(err));
      setBusy(false);
    }
  }

  if (forgot) {
    return <StaffForgotPassword onBack={() => setForgot(false)} />;
  }

  return (
    <div className="luxe-form">
      <div className="luxe-form-head">
        <p className="luxe-kicker">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="11" width="12" height="9" rx="2" />
            <path d="M9 11V8a3 3 0 0 1 6 0v3" />
          </svg>
          Staff &amp; Owner Portal
        </p>
        <h1>Welcome back</h1>
        <p className="luxe-copy">Select your venue to access your live operations board.</p>

        <div className="luxe-tabs" role="tablist" aria-label="Venue">
          <button type="button" role="tab" aria-selected={venueTab === "restaurant"} onClick={() => setVenueTab("restaurant")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 3v8M6 3v5a2 2 0 0 0 4 0V3M16 3v18M16 3c2 0 3 2 3 5v2h-3" />
            </svg>
            Restaurant
          </button>
          <button type="button" role="tab" aria-selected={venueTab === "hotel"} onClick={() => setVenueTab("hotel")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20V8l8-4 8 4v12" />
              <path d="M9 20v-6h6v6" />
            </svg>
            Hotel
          </button>
        </div>
      </div>

      <form method="post" action="/login" onSubmit={onSubmit} className="luxe-fields" autoComplete="on" noValidate>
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
                clearField("email");
              }}
              onBlur={() => {
                const checked = validateLogin(email, password);
                setErrors((current) => ({ ...current, email: checked.ok ? undefined : checked.fields.email }));
              }}
              type="email"
              name="email"
              autoComplete="username"
              required
              maxLength={120}
              spellCheck={false}
              placeholder=" "
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "login-email-error" : undefined}
            />
            <span className="auth-float-label">Email / ID</span>
          </span>
          {errors.email ? (
            <em id="login-email-error" className="auth-field-error" role="alert">
              {errors.email}
            </em>
          ) : null}
        </label>
        <AuthPasswordField
          label="Password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            clearField("password");
          }}
          onBlur={() => {
            const checked = validateLogin(email, password);
            setErrors((current) => ({ ...current, password: checked.ok ? undefined : checked.fields.password }));
          }}
          name="password"
          autoComplete="current-password"
          minLength={8}
          icon
          error={errors.password}
          errorId="login-password-error"
        />
        <p className="luxe-forgot">
          <button type="button" className="luxe-text-btn" onClick={() => setForgot(true)}>
            Forgot password?
          </button>
        </p>
        {error ? <p className="luxe-error">{error}</p> : null}
        <button type="submit" disabled={busy} className="luxe-submit">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      {venueTab === "hotel" ? (
        <p className="luxe-switch">
          Launching a hotel property? <Link href="/hotel-signup">Create a hotel account</Link>
        </p>
      ) : (
        <p className="luxe-switch">
          Launching a restaurant? <Link href="/restaurant-signup">Create a restaurant account</Link>
        </p>
      )}
    </div>
  );
}
