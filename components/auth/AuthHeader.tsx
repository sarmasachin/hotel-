"use client";

import { useState } from "react";
import Image from "next/image";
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

export function AuthHeader({ venue }: { venue: "restaurant" | "hotel" }) {
  const [open, setOpen] = useState(false);
  const restaurant = venue === "restaurant";

  return (
    <header className="auth-header">
      <div className="auth-header-inner">
        <Link href="/" className="auth-brand" onClick={() => setOpen(false)}>
          <Image className="auth-mark" src="/qormenu-mark.svg" alt="" width={40} height={40} />
          {LANDING_BRAND}
        </Link>
        <nav className="auth-nav" aria-label="Landing">
          {LINKS.map((link) =>
            link.href === "/" ? (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ) : (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ),
          )}
        </nav>
        <div className="auth-header-actions">
          {restaurant ? null : (
            <Link href={RESTAURANT_LOGIN} className="auth-header-link">
              Restaurant login
            </Link>
          )}
          {restaurant ? (
            <Link href={HOTEL_LOGIN} className="auth-header-link">
              Hotel login
            </Link>
          ) : null}
          <Link href={RESTAURANT_DEMO} className="auth-header-cta">
            Try demo
          </Link>
          <button
            type="button"
            className="auth-menu-btn"
            aria-expanded={open}
            aria-controls="auth-mobile-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {open ? (
        <nav id="auth-mobile-nav" className="auth-mobile-nav" aria-label="Mobile">
          {LINKS.map((link) =>
            link.href === "/" ? (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
                {link.label}
              </Link>
            ) : (
              <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
                {link.label}
              </a>
            ),
          )}
          {restaurant ? null : (
            <Link href={RESTAURANT_LOGIN} className="auth-header-link" onClick={() => setOpen(false)}>
              Restaurant login
            </Link>
          )}
          {restaurant ? (
            <Link href={HOTEL_LOGIN} className="auth-header-link" onClick={() => setOpen(false)}>
              Hotel login
            </Link>
          ) : null}
          <Link href={RESTAURANT_DEMO} onClick={() => setOpen(false)}>
            Try restaurant demo
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
