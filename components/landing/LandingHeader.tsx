"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import {
  HOTEL_LOGIN,
  LANDING_BRAND,
  RESTAURANT_DEMO,
  RESTAURANT_LOGIN,
} from "@/components/landing/landing-content";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/#restaurant", label: "Restaurant" },
  { href: "/#hotel", label: "Hotel" },
  { href: "/#how", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#contact", label: "Contact" },
] as const;

export function LandingHeader() {
  const [open, setOpen] = useState(false);

  function onHomeClick(event: MouseEvent<HTMLAnchorElement>) {
    setOpen(false);
    if (window.location.pathname !== "/") return;
    event.preventDefault();
    if (window.location.hash) {
      window.history.replaceState(window.history.state, "", "/");
    }
    window.scrollTo(0, 0);
  }

  return (
    <header className="lp-header">
      <div className="lp-wrap lp-header-inner">
        <Link href="/" className="lp-brand" onClick={() => setOpen(false)}>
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
          <Link href={RESTAURANT_LOGIN} className="lp-text-link lp-login-link">
            Restaurant login
          </Link>
          <Link href={HOTEL_LOGIN} className="lp-text-link lp-login-link">
            Hotel login
          </Link>
          <Link href={RESTAURANT_DEMO} className="lp-btn lp-btn-small">
            Try demo
          </Link>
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
          <Link href={RESTAURANT_LOGIN} className="lp-login-link" onClick={() => setOpen(false)}>
            Restaurant login
          </Link>
          <Link href={HOTEL_LOGIN} className="lp-login-link" onClick={() => setOpen(false)}>
            Hotel login
          </Link>
          <Link href={RESTAURANT_DEMO} onClick={() => setOpen(false)}>
            Try restaurant demo
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
