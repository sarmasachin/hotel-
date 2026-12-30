"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthPasswordField } from "@/components/auth/AuthPasswordField";
import { SignupCodeStep } from "@/components/auth/SignupCodeStep";
import { SignupHoneypot } from "@/components/auth/SignupHoneypot";
import { loginHref, menuHref } from "@/lib/paths";
import { validateRestaurantSignup, type RestaurantSignupFields } from "@/lib/auth-validate";

type CreatedStaff = { email: string; role: string };

export function RestaurantSignupForm() {
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [restaurantName, setRestaurantName] = useState("");
  const [slug, setSlug] = useState("");
  const [upiId, setUpiId] = useState("");
  const [errors, setErrors] = useState<RestaurantSignupFields>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [createdSlug, setCreatedSlug] = useState("");
  const [staff, setStaff] = useState<CreatedStaff[]>([]);
  const [pendingEmail, setPendingEmail] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");

  const values = { ownerName, email, password, restaurantName, slug, upiId };

  function clearField(field: keyof RestaurantSignupFields) {
    setErrors((current) => {
      if (!current[field]) return current;
      const copy = { ...current };
      delete copy[field];
      return copy;
    });
  }

  function blurField(field: keyof RestaurantSignupFields) {
    const checked = validateRestaurantSignup(values);
    setErrors((current) => ({ ...current, [field]: checked.ok ? undefined : checked.fields[field] }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const checked = validateRestaurantSignup(values);
    if (!checked.ok) {
      setErrors(checked.fields);
      setError("");
      return;
    }
    setBusy(true);
    setErrors({});
    setError("");
    try {
      const response = await fetch("/api/restaurant/signup", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...checked.data, companyWebsite }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        fields?: RestaurantSignupFields;
        pending?: boolean;
        email?: string;
        demoCode?: string;
      };
      if (!response.ok || !data.ok || !data.pending) {
        if (data.fields) setErrors(data.fields);
        else setError(data.error || "Could not create the restaurant owner account.");
        return;
      }
      setPendingEmail(data.email || checked.data.email);
      setDemoCode(data.demoCode || "");
      setPassword("");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (pendingEmail && !createdSlug) {
    return (
      <SignupCodeStep
        email={pendingEmail}
        venue="restaurant"
        demoCode={demoCode}
        onVerified={(data) => {
          const restaurant = data.restaurant as { slug?: string } | undefined;
          if (!restaurant?.slug) return;
          setCreatedSlug(restaurant.slug);
          setStaff(Array.isArray(data.staff) ? (data.staff as CreatedStaff[]) : []);
        }}
      />
    );
  }

  if (createdSlug) {
    return (
      <div className="auth-form">
        <p className="auth-form-kicker">Restaurant owner</p>
        <h1>Account created</h1>
        <p className="auth-copy">Sign in with the owner email and password you just chose. Set staff passwords from the owner dashboard after sign-in.</p>
        <p className="auth-created">
          Guest menu: <Link href={menuHref(createdSlug, "1")}>/{createdSlug}?table=1</Link>
        </p>
        {staff.length > 0 ? (
          <ul className="auth-staff-list">
            {staff.map((entry) => (
              <li key={entry.email}>
                <p className="auth-staff-role">{entry.role}</p>
                <p>ID: {entry.email}</p>
              </li>
            ))}
          </ul>
        ) : null}
        <Link href={loginHref()} className="auth-link-btn">
          Go to staff login
        </Link>
      </div>
    );
  }

  return (
    <form method="post" action="/restaurant-signup" onSubmit={(event) => void onSubmit(event)} className="auth-form" noValidate>
      <div className="auth-form-head">
        <p className="auth-form-kicker">Restaurant owner</p>
        <h1>Create restaurant account</h1>
        <p className="auth-copy">One owner account starts with one restaurant, a starter menu, and 12 table QR codes.</p>
      </div>
      <SignupHoneypot value={companyWebsite} onChange={setCompanyWebsite} />
      <div className="auth-fields">
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input
              value={ownerName}
              onChange={(e) => {
                setOwnerName(e.target.value);
                clearField("ownerName");
              }}
              onBlur={() => blurField("ownerName")}
              required
              minLength={2}
              maxLength={60}
              placeholder=" "
              aria-invalid={Boolean(errors.ownerName)}
              aria-describedby={errors.ownerName ? "restaurant-owner-error" : undefined}
            />
            <span className="auth-float-label">Owner name</span>
          </span>
          {errors.ownerName ? <em id="restaurant-owner-error" className="auth-field-error" role="alert">{errors.ownerName}</em> : null}
        </label>
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearField("email");
              }}
              onBlur={() => blurField("email")}
              required
              maxLength={120}
              placeholder=" "
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "restaurant-email-error" : undefined}
            />
            <span className="auth-float-label">Owner email</span>
          </span>
          {errors.email ? <em id="restaurant-email-error" className="auth-field-error" role="alert">{errors.email}</em> : null}
        </label>
        <AuthPasswordField
          label="Password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            clearField("password");
          }}
          onBlur={() => blurField("password")}
          name="password"
          autoComplete="new-password"
          minLength={10}
          error={errors.password}
          errorId="restaurant-password-error"
        />
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input
              value={restaurantName}
              onChange={(e) => {
                setRestaurantName(e.target.value);
                clearField("restaurantName");
              }}
              onBlur={() => blurField("restaurantName")}
              required
              minLength={2}
              maxLength={60}
              placeholder=" "
              aria-invalid={Boolean(errors.restaurantName)}
              aria-describedby={errors.restaurantName ? "restaurant-name-error" : undefined}
            />
            <span className="auth-float-label">Restaurant name</span>
          </span>
          {errors.restaurantName ? <em id="restaurant-name-error" className="auth-field-error" role="alert">{errors.restaurantName}</em> : null}
        </label>
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value);
                clearField("slug");
              }}
              onBlur={() => blurField("slug")}
              maxLength={40}
              placeholder=" "
              aria-invalid={Boolean(errors.slug)}
              aria-describedby={errors.slug ? "restaurant-slug-error" : undefined}
            />
            <span className="auth-float-label">Restaurant link, optional</span>
          </span>
          {errors.slug ? <em id="restaurant-slug-error" className="auth-field-error" role="alert">{errors.slug}</em> : null}
        </label>
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input
              value={upiId}
              onChange={(e) => {
                setUpiId(e.target.value);
                clearField("upiId");
              }}
              onBlur={() => blurField("upiId")}
              maxLength={80}
              placeholder=" "
              aria-invalid={Boolean(errors.upiId)}
              aria-describedby={errors.upiId ? "restaurant-upi-error" : undefined}
            />
            <span className="auth-float-label">UPI ID, optional</span>
          </span>
          {errors.upiId ? <em id="restaurant-upi-error" className="auth-field-error" role="alert">{errors.upiId}</em> : null}
        </label>
      </div>
      <div className="auth-form-foot">
        {error ? <p className="auth-error">{error}</p> : null}
        <button type="submit" disabled={busy} className="auth-submit">
          {busy ? "Creating…" : "Create account"}
        </button>
        <p className="auth-switch">
          Already have an account? <Link href={loginHref()}>Sign in</Link>
        </p>
      </div>
    </form>
  );
}
