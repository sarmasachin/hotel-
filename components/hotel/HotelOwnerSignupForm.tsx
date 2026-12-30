"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthPasswordField } from "@/components/auth/AuthPasswordField";
import { loginHref } from "@/lib/paths";

type CreatedStaff = { email: string; role: string; password: string };

export function HotelOwnerSignupForm() {
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hotelName, setHotelName] = useState("");
  const [slug, setSlug] = useState("");
  const [reception, setReception] = useState("Reception");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [createdSlug, setCreatedSlug] = useState("");
  const [staff, setStaff] = useState<CreatedStaff[]>([]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/hotel/signup", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerName,
          email,
          password,
          hotelName,
          slug,
          reception,
          phone,
          address,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        hotel?: { slug: string };
        staff?: CreatedStaff[];
      };
      if (!response.ok || !data.ok || !data.hotel) {
        setError(data.error || "Could not create the hotel owner account.");
        return;
      }
      setCreatedSlug(data.hotel.slug);
      setStaff(Array.isArray(data.staff) ? data.staff : []);
      setPassword("");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (createdSlug) {
    return (
      <div className="auth-form">
        <p className="auth-form-kicker">Hotel owner</p>
        <h1>Account created</h1>
        <p className="auth-copy">Sign in with the owner email and password you just chose. Staff passwords are shown once.</p>
        {staff.length > 0 ? (
          <ul className="auth-staff-list">
            {staff.map((entry) => (
              <li key={entry.email}>
                <p className="auth-staff-role">{entry.role}</p>
                <p>ID: {entry.email}</p>
                <p>Password: {entry.password}</p>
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
    <form onSubmit={(event) => void onSubmit(event)} className="auth-form">
      <p className="auth-form-kicker">Hotel owner</p>
      <h1>Create hotel account</h1>
      <p className="auth-copy">One owner account starts with one hotel. You can add more hotels after sign-in.</p>
      <div className="auth-fields">
        <label className="auth-field">
          Owner name
          <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required minLength={2} maxLength={60} />
        </label>
        <label className="auth-field">
          Owner email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={120} />
        </label>
        <AuthPasswordField label="Password" value={password} onChange={setPassword} name="password" autoComplete="new-password" minLength={8} />
        <label className="auth-field">
          Hotel name
          <input value={hotelName} onChange={(e) => setHotelName(e.target.value)} required minLength={2} maxLength={80} />
        </label>
        <label className="auth-field">
          Hotel link, optional
          <input value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={40} />
        </label>
        <label className="auth-field">
          Reception
          <input value={reception} onChange={(e) => setReception(e.target.value)} required minLength={2} maxLength={120} />
        </label>
        <label className="auth-field">
          Phone
          <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} />
        </label>
        <label className="auth-field">
          Address
          <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={160} />
        </label>
      </div>
      {error ? <p className="auth-error">{error}</p> : null}
      <button type="submit" disabled={busy} className="auth-submit">
        {busy ? "Creating…" : "Create account"}
      </button>
      <p className="auth-switch">
        Already have an account? <Link href={loginHref()}>Sign in</Link>
      </p>
    </form>
  );
}
