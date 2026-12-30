"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { HOTEL_LOGIN, RESTAURANT_LOGIN } from "@/components/landing/landing-content";
import {
  loadLandingSession,
  peekLandingSession,
  setLandingSession,
  syncSignedInClass,
  type LandingSessionUser,
} from "@/components/landing/landing-session";
import { staffHomePath } from "@/lib/paths";
import "@/app/landing-profile.css";

export function LandingSessionLinks({
  place,
  onNavigate,
  initialUser = null,
  sessionPending = false,
}: {
  place: "header" | "mobile" | "footer";
  onNavigate?: () => void;
  initialUser?: LandingSessionUser | null;
  sessionPending?: boolean;
}) {
  const [user, setUser] = useState<LandingSessionUser | null>(initialUser);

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

  if (sessionPending) return null;

  if (user) {
    const dashboard = staffHomePath(user.role, user.slug, user.venue || "restaurant");
    const className = place === "header" ? "lp-text-link lp-login-link" : place === "mobile" ? "lp-login-link" : undefined;
    return (
      <Link href={dashboard} className={className} onClick={onNavigate}>
        Dashboard
      </Link>
    );
  }

  if (place === "footer") {
    return (
      <>
        <Link href={RESTAURANT_LOGIN} className="lp-guest-action">Restaurant login</Link>
        <Link href={HOTEL_LOGIN} className="lp-guest-action">Hotel login</Link>
      </>
    );
  }

  const className = `${place === "header" ? "lp-text-link lp-login-link" : "lp-login-link"} lp-guest-action`;
  return (
    <>
      <Link href={RESTAURANT_LOGIN} className={className} onClick={onNavigate}>
        Restaurant login
      </Link>
      <Link href={HOTEL_LOGIN} className={className} onClick={onNavigate}>
        Hotel login
      </Link>
    </>
  );
}
