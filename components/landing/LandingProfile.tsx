"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { RESTAURANT_DEMO } from "@/components/landing/landing-content";
import {
  loadLandingSession,
  peekLandingSession,
  setLandingSession,
  syncSignedInClass,
  type LandingSessionUser,
} from "@/components/landing/landing-session";
import "@/app/landing-profile.css";
import { friendlyFetchError } from "@/lib/app-error";

type SessionUser = LandingSessionUser;

function readBrowserCookie(name: string) {
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}

function roleLabel(role: SessionUser["role"], venue: "restaurant" | "hotel") {
  if (role === "owner") return venue === "hotel" ? "Hotel owner" : "Restaurant owner";
  if (role === "kitchen") return venue === "hotel" ? "Room service" : "Kitchen";
  if (role === "reception") return venue === "hotel" ? "Front desk" : "Reception";
  if (role === "waiter") return "Waiter";
  return "Housekeeping";
}

function initial(name: string, email: string) {
  const source = name.trim() || email.trim();
  return source ? source.slice(0, 1).toUpperCase() : "P";
}

export function LandingProfile({
  place,
  onNavigate,
  initialUser = null,
  sessionPending = false,
}: {
  place: "header" | "mobile";
  onNavigate?: () => void;
  initialUser?: LandingSessionUser | null;
  sessionPending?: boolean;
}) {
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    syncSignedInClass();
    if (initialUser) {
      setUser(initialUser);
      return;
    }
    const cached = peekLandingSession()?.user;
    if (cached) setUser(cached);
  }, [initialUser]);

  useEffect(() => {
    let stop = false;
    setLandingSession(initialUser);
    loadLandingSession().then((next) => {
      if (stop) return;
      setUser(next);
    });
    return () => {
      stop = true;
    };
  }, [initialUser]);

  useEffect(() => {
    if (!open || place !== "header") return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, place]);

  async function logout() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/staff/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
      });
      if (!response.ok) {
        setError("Could not log out. Try again.");
        setBusy(false);
        return;
      }
      setLandingSession(null);
      onNavigate?.();
      window.location.assign("/");
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't log out. Try again."));
      setBusy(false);
    }
  }

  if (sessionPending) return null;

  if (!user) {
    if (place === "mobile") {
      return (
        <Link href={RESTAURANT_DEMO} className="lp-guest-action" onClick={onNavigate}>
          Try restaurant demo
        </Link>
      );
    }
    return (
      <Link href={RESTAURANT_DEMO} className="lp-btn lp-btn-small lp-guest-action">
        Try demo
      </Link>
    );
  }

  const venue = user.venue || "restaurant";
  const label = roleLabel(user.role, venue);

  const details = (
    <>
      <div className="lp-profile-who">
        <span className="lp-profile-avatar" aria-hidden="true">
          {initial(user.name, user.email)}
        </span>
        <div>
          <p className="lp-profile-name">{user.name || "Signed in"}</p>
          <p className="lp-profile-email">{user.email}</p>
          <p className="lp-profile-meta">
            {venue === "hotel" ? "Hotel" : "Restaurant"} · {label}
          </p>
        </div>
      </div>
      {error ? <p className="lp-profile-error">{error}</p> : null}
      <button type="button" className="lp-profile-logout" onClick={() => void logout()} disabled={busy}>
        {busy ? "Logging out…" : "Logout"}
      </button>
    </>
  );

  if (place === "mobile") {
    return <div className="lp-profile-mobile">{details}</div>;
  }

  return (
    <div className="lp-profile-slot" ref={rootRef}>
      <button
        type="button"
        className="lp-profile-btn"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="lp-profile-avatar" aria-hidden="true">
          {initial(user.name, user.email)}
        </span>
        Profile
      </button>
      {open ? (
        <div id={menuId} className="lp-profile-menu" role="menu">
          {details}
        </div>
      ) : null}
    </div>
  );
}
