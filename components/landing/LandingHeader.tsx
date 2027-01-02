"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { LandingProfile } from "@/components/landing/LandingProfile";
import { LandingSessionLinks } from "@/components/landing/LandingSessionLinks";
import { LANDING_BRAND } from "@/components/landing/landing-content";
import type { LandingSessionUser } from "@/components/landing/landing-session";

export function scrollHomeIfNeeded(event: MouseEvent<HTMLAnchorElement>) {
  if (window.location.pathname !== "/") return;
  event.preventDefault();
  if (window.location.hash) {
    window.history.replaceState(window.history.state, "", "/");
  }
  window.scrollTo(0, 0);
}

export function LandingBrandLink() {
  return (
    <Link href="/" className="lp-brand" onClick={scrollHomeIfNeeded}>
      <img className="lp-mark" src="/qormenu-mark.svg" alt="" width={40} height={40} />
      {LANDING_BRAND}
    </Link>
  );
}

const LINKS = [
  { href: "/#experiences", label: "Experiences" },
  { href: "/#restaurant", label: "Restaurant" },
  { href: "/#hotel", label: "Hotel" },
  { href: "/#platform", label: "Platform" },
  { href: "/#contact", label: "Contact" },
] as const;

export function LandingHeader({
  initialUser = null,
  sessionPending = false,
}: {
  initialUser?: LandingSessionUser | null;
  sessionPending?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastYRef = useRef(0);

  useEffect(() => {
    lastYRef.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastYRef.current;
      if (Math.abs(delta) < 8) return;
      if (y < 48) {
        setHidden(false);
      } else if (delta > 0 && y > 72) {
        setHidden(true);
        setOpen(false);
      } else if (delta < 0) {
        setHidden(false);
        setOpen(false);
      }
      lastYRef.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function onHomeClick(event: MouseEvent<HTMLAnchorElement>) {
    setOpen(false);
    scrollHomeIfNeeded(event);
  }

  return (
    <header className={`lp-header${hidden ? " is-hidden" : ""}`}>
      <div className="lp-wrap lp-header-inner">
        <Link href="/" className="lp-brand" onClick={onHomeClick}>
          <img className="lp-mark" src="/qormenu-mark.svg" alt="" width={40} height={40} />
          {LANDING_BRAND}
        </Link>
        <nav className="lp-nav" aria-label="Landing">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="lp-header-actions">
          <LandingSessionLinks place="header" initialUser={initialUser} sessionPending={sessionPending} />
          <LandingProfile place="header" initialUser={initialUser} sessionPending={sessionPending} />
          <button
            type="button"
            className="lp-menu-btn"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="lp-mobile-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>
      {open ? (
        <nav id="lp-mobile-nav" className="lp-mobile-nav" aria-label="Mobile">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
          <LandingSessionLinks
            place="mobile"
            initialUser={initialUser}
            sessionPending={sessionPending}
            onNavigate={() => setOpen(false)}
          />
          <LandingProfile
            place="mobile"
            initialUser={initialUser}
            sessionPending={sessionPending}
            onNavigate={() => setOpen(false)}
          />
        </nav>
      ) : null}
    </header>
  );
}
