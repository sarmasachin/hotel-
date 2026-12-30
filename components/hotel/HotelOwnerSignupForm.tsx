"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthPasswordField } from "@/components/auth/AuthPasswordField";
import { SignupCodeStep } from "@/components/auth/SignupCodeStep";
import { SignupHoneypot } from "@/components/auth/SignupHoneypot";
import { loginHref } from "@/lib/paths";
import { validateHotelSignup, type HotelSignupFields } from "@/lib/auth-validate";

type CreatedStaff = { email: string; role: string };

export function HotelOwnerSignupForm() {
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hotelName, setHotelName] = useState("");
  const [slug, setSlug] = useState("");
  const [reception, setReception] = useState("Reception");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<HotelSignupFields>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [createdSlug, setCreatedSlug] = useState("");
  const [staff, setStaff] = useState<CreatedStaff[]>([]);
  const [pendingEmail, setPendingEmail] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");

  const values = { ownerName, email, password, hotelName, slug, reception, phone, address };

  function clearField(field: keyof HotelSignupFields) {
    setErrors((current) => {
      if (!current[field]) return current;
      const copy = { ...current };
      delete copy[field];
      return copy;
    });
  }

  function blurField(field: keyof HotelSignupFields) {
    const checked = validateHotelSignup(values);
    setErrors((current) => ({ ...current, [field]: checked.ok ? undefined : checked.fields[field] }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const checked = validateHotelSignup(values);
    if (!checked.ok) {
      setErrors(checked.fields);
      setError("");
      return;
    }
    setBusy(true);
    setErrors({});
    setError("");
    try {
      const response = await fetch("/api/hotel/signup", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...checked.data, companyWebsite }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        fields?: HotelSignupFields;
        pending?: boolean;
        email?: string;
        demoCode?: string;
      };
      if (!response.ok || !data.ok || !data.pending) {
        if (data.fields) setErrors(data.fields);
        else setError(data.error || "Could not create the hotel owner account.");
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
        venue="hotel"
        demoCode={demoCode}
        onVerified={(data) => {
          const hotel = data.hotel as { slug?: string } | undefined;
          if (!hotel?.slug) return;
          setCreatedSlug(hotel.slug);
          setStaff(Array.isArray(data.staff) ? (data.staff as CreatedStaff[]) : []);
        }}
      />
    );
  }

  if (createdSlug) {
    return (
      <div className="auth-form">
        <p className="auth-form-kicker">Hotel owner</p>
        <h1>Account created</h1>
        <p className="auth-copy">Sign in with the owner email and password you just chose. Set staff passwords from the hotel dashboard after sign-in.</p>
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
    <form method="post" action="/hotel-signup" onSubmit={(event) => void onSubmit(event)} className="auth-form" noValidate>
      <div className="auth-form-head">
        <p className="auth-form-kicker">Hotel owner</p>
        <h1>Create hotel account</h1>
        <p className="auth-copy">One owner account starts with one hotel. You can add more hotels after sign-in.</p>
      </div>
      <SignupHoneypot value={companyWebsite} onChange={setCompanyWebsite} />
      <div className="auth-fields">
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input value={ownerName} onChange={(e) => { setOwnerName(e.target.value); clearField("ownerName"); }} onBlur={() => blurField("ownerName")} required minLength={2} maxLength={60} placeholder=" " aria-invalid={Boolean(errors.ownerName)} aria-describedby={errors.ownerName ? "hotel-owner-error" : undefined} />
            <span className="auth-float-label">Owner name</span>
          </span>
          {errors.ownerName ? <em id="hotel-owner-error" className="auth-field-error" role="alert">{errors.ownerName}</em> : null}
        </label>
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); clearField("email"); }} onBlur={() => blurField("email")} required maxLength={120} placeholder=" " aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "hotel-email-error" : undefined} />
            <span className="auth-float-label">Owner email</span>
          </span>
          {errors.email ? <em id="hotel-email-error" className="auth-field-error" role="alert">{errors.email}</em> : null}
        </label>
        <AuthPasswordField label="Password" value={password} onChange={(value) => { setPassword(value); clearField("password"); }} onBlur={() => blurField("password")} name="password" autoComplete="new-password" minLength={10} error={errors.password} errorId="hotel-password-error" />
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input value={hotelName} onChange={(e) => { setHotelName(e.target.value); clearField("hotelName"); }} onBlur={() => blurField("hotelName")} required minLength={2} maxLength={80} placeholder=" " aria-invalid={Boolean(errors.hotelName)} aria-describedby={errors.hotelName ? "hotel-name-error" : undefined} />
            <span className="auth-float-label">Hotel name</span>
          </span>
          {errors.hotelName ? <em id="hotel-name-error" className="auth-field-error" role="alert">{errors.hotelName}</em> : null}
        </label>
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input value={slug} onChange={(e) => { setSlug(e.target.value); clearField("slug"); }} onBlur={() => blurField("slug")} maxLength={40} placeholder=" " aria-invalid={Boolean(errors.slug)} aria-describedby={errors.slug ? "hotel-slug-error" : undefined} />
            <span className="auth-float-label">Hotel link, optional</span>
          </span>
          {errors.slug ? <em id="hotel-slug-error" className="auth-field-error" role="alert">{errors.slug}</em> : null}
        </label>
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input value={reception} onChange={(e) => { setReception(e.target.value); clearField("reception"); }} onBlur={() => blurField("reception")} required minLength={2} maxLength={120} placeholder=" " aria-invalid={Boolean(errors.reception)} aria-describedby={errors.reception ? "hotel-reception-error" : undefined} />
            <span className="auth-float-label">Reception</span>
          </span>
          {errors.reception ? <em id="hotel-reception-error" className="auth-field-error" role="alert">{errors.reception}</em> : null}
        </label>
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input value={phone} onChange={(e) => { setPhone(e.target.value); clearField("phone"); }} onBlur={() => blurField("phone")} maxLength={40} placeholder=" " aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "hotel-phone-error" : undefined} />
            <span className="auth-float-label">Phone</span>
          </span>
          {errors.phone ? <em id="hotel-phone-error" className="auth-field-error" role="alert">{errors.phone}</em> : null}
        </label>
        <label className="auth-field auth-float">
          <span className="auth-float-box">
            <input value={address} onChange={(e) => { setAddress(e.target.value); clearField("address"); }} onBlur={() => blurField("address")} maxLength={160} placeholder=" " aria-invalid={Boolean(errors.address)} aria-describedby={errors.address ? "hotel-address-error" : undefined} />
            <span className="auth-float-label">Address</span>
          </span>
          {errors.address ? <em id="hotel-address-error" className="auth-field-error" role="alert">{errors.address}</em> : null}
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
