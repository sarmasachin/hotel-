"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  HOTEL_DEMO,
  HOTEL_LOGIN,
  HOTEL_SIGNUP,
  LANDING_BRAND,
  RESTAURANT_DEMO,
  RESTAURANT_LOGIN,
  RESTAURANT_SIGNUP,
} from "@/components/landing/landing-content";

export function AuthMenu({
  venue,
  mode,
}: {
  venue: "restaurant" | "hotel";
  mode: "login" | "register";
}) {
  const [open, setOpen] = useState(false);
  const hotel = venue === "hotel";
  const demoHref = hotel ? HOTEL_DEMO : RESTAURANT_DEMO;
  const actionHref = mode === "login" ? (hotel ? HOTEL_SIGNUP : RESTAURANT_SIGNUP) : hotel ? HOTEL_LOGIN : RESTAURANT_LOGIN;
  const actionLabel = mode === "login" ? "Create Account" : "Sign in";

  return (
    <header className="auth-menu">
      <div className="auth-menu-inner">
        <div className="auth-menu-left">
          <Link href="/" className="auth-menu-brand" onClick={() => setOpen(false)}>
            <Image src="/qormenu-mark.svg" alt="" width={40} height={40} />
            {LANDING_BRAND}
          </Link>
          <Link href="/" className="auth-menu-back">
            ← Back to Home
          </Link>
        </div>
        <nav className="auth-menu-links" aria-label="Account">
          <Link href="/">Home</Link>
          <a href="/#features">Features</a>
          <a href="/#contact">Pricing</a>
          <Link href={demoHref}>Try Demo</Link>
          <Link href={actionHref} className="auth-menu-cta">
            {actionLabel}
          </Link>
        </nav>
        <button
          type="button"
          className="auth-menu-toggle"
          aria-expanded={open}
          aria-controls="auth-menu-mobile"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open ? (
        <nav id="auth-menu-mobile" className="auth-menu-mobile" aria-label="Mobile account">
          <Link href="/" onClick={() => setOpen(false)}>
            Home
          </Link>
          <a href="/#features" onClick={() => setOpen(false)}>
            Features
          </a>
          <a href="/#contact" onClick={() => setOpen(false)}>
            Pricing
          </a>
          <Link href={demoHref} onClick={() => setOpen(false)}>
            Try Demo
          </Link>
          <Link href={actionHref} className="auth-menu-cta" onClick={() => setOpen(false)}>
            {actionLabel}
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
