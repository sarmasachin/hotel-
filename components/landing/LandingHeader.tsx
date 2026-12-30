"use client";

import { useState, type MouseEvent } from "react";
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
  { href: "/", label: "Home" },
  { href: "/#restaurant", label: "Restaurant" },
  { href: "/#hotel", label: "Hotel" },
  { href: "/#how", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#faq", label: "FAQ" },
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

  function onHomeClick(event: MouseEvent<HTMLAnchorElement>) {
    setOpen(false);
    scrollHomeIfNeeded(event);
  }

  return (
    <header className="lp-header">
      <div className="lp-wrap lp-header-inner">
        <Link href="/" className="lp-brand" onClick={onHomeClick}>
          <img className="lp-mark" src="/qormenu-mark.svg" alt="" width={40} height={40} />
          {LANDING_BRAND}
        </Link>
        <nav className="lp-nav" aria-label="Landing">
          {LINKS.map((link) =>
            link.href === "/" ? (
              <Link key={link.href} href={link.href} onClick={onHomeClick}>
                {link.label}
              </Link>
            ) : (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ),
          )}
        </nav>
        <div className="lp-header-actions">
          <LandingSessionLinks place="header" initialUser={initialUser} sessionPending={sessionPending} />
          <LandingProfile place="header" initialUser={initialUser} sessionPending={sessionPending} />
          <button
            type="button"
            className="lp-menu-btn"
            aria-expanded={open}
            aria-controls="lp-mobile-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {open ? (
        <nav id="lp-mobile-nav" className="lp-mobile-nav" aria-label="Mobile">
          {LINKS.map((link) =>
            link.href === "/" ? (
              <Link key={link.href} href={link.href} onClick={onHomeClick}>
                {link.label}
              </Link>
            ) : (
              <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
                {link.label}
              </a>
            ),
          )}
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
