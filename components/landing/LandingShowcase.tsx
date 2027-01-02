"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { HOTEL_DEMO, RESTAURANT_DEMO } from "@/components/landing/landing-content";

type ChapterId = "dining" | "suite" | "owner";

const CHAPTERS = [
  {
    id: "dining" as const,
    numeral: "I",
    tab: "Dining Table",
    kicker: "Restaurant QR Experience",
    title: "An effortless menu guests love to browse.",
    copy: "Guests scan the brass stand on Table 12, browse warm photography with dietary marks, place orders directly to the kitchen, and summon service without waving a hand.",
    ctaLabel: "Open QorMenu Restaurant demo",
    ctaHref: RESTAURANT_DEMO,
    image: "/landing/dining-editorial.jpg",
    alt: "Candlelit luxury Indian fine-dining table with stoneware bowls and brass cutlery",
    badge: "Table 12 · Live Kitchen Sync",
    rows: [
      { label: "Paneer Tikka", meta: "Starter · Veg", value: "₹260", state: "Preparing" },
      { label: "Dal Tadka", meta: "Main · Veg", value: "₹210", state: "Served" },
      { label: "Butter Naan × 2", meta: "Bread · Veg", value: "₹110", state: "Ready" },
    ],
    footLeft: "Estimated pass time",
    footRight: "8 min · Live tracker",
  },
  {
    id: "suite" as const,
    numeral: "II",
    tab: "Hotel Suite",
    kicker: "Private In-Room Concierge",
    title: "Calm hospitality, locked behind stay verification.",
    copy: "Every suite carries its own private QR. Wi-Fi credentials, in-room dining, and housekeeping requests remain discreetly locked until the guest confirms a one-time check-in code.",
    ctaLabel: "Open QorMenu Hotel demo",
    ctaHref: HOTEL_DEMO,
    image: "/landing/hotel-suite.jpg",
    alt: "Minimalist five-star boutique hotel suite with crisp ivory linen and morning light",
    badge: "Room 204 · OTP Verified",
    rows: [
      { label: "Wi-Fi Network", meta: "QorMenu-Guest", value: "Copied", state: "Unlocked" },
      { label: "Extra Towels", meta: "Housekeeping · ~10m", value: "REQ-201", state: "Assigned" },
      { label: "Ginger Masala Chai", meta: "Room service", value: "₹90", state: "On tray" },
    ],
    footLeft: "Stay privacy shield",
    footRight: "Auto-locks on checkout",
  },
  {
    id: "owner" as const,
    numeral: "III",
    tab: "Owner Desk",
    kicker: "Owner Command Desk",
    title: "Every table, suite, and rupee on one composed screen.",
    copy: "Follow active stays, kitchen tickets, housekeeping turns, GST folios, and staff permissions from a single desk—without radio chatter or lost paper slips.",
    ctaLabel: "Explore live demos",
    ctaHref: HOTEL_DEMO,
    image: "/landing/owner-desk.jpg",
    alt: "Warm dark walnut and travertine hotel concierge desk with brass lamp and leather folio",
    badge: "Executive Desk · Today",
    rows: [
      { label: "Live Room Folio", meta: "Room 204 · GST 5%", value: "₹4,505", state: "Open" },
      { label: "Kitchen Queue", meta: "Dine-in & Suites", value: "3 tickets", state: "On time" },
      { label: "Housekeeping", meta: "12 suites tracked", value: "10 ready", state: "Synced" },
    ],
    footLeft: "Multi-role security",
    footRight: "Owner · Desk · Kitchen",
  },
] as const;

export function LandingShowcase() {
  const [active, setActive] = useState<ChapterId>("dining");
  const current = CHAPTERS.find((c) => c.id === active) || CHAPTERS[0];

  return (
    <section id="experiences" className="qx-chapter qx-ivory">
      <div className="qx-wrap">
        <div className="qx-section-head">
          <div>
            <p className="qx-eyebrow">The Experience</p>
            <h2 className="qx-display">
              Designed for rooms people <em>remember.</em>
            </h2>
          </div>
          <div className="qx-switcher" role="tablist" aria-label="Product experiences">
            {CHAPTERS.map((chapter) => (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={active === chapter.id}
                className={`qx-switch-btn ${active === chapter.id ? "is-active" : ""}`}
                onClick={() => setActive(chapter.id)}
              >
                <span className="qx-numeral">{chapter.numeral}.</span> {chapter.tab}
              </button>
            ))}
          </div>
        </div>

        <div className="qx-showcase-grid">
          <div className="qx-photo-frame qx-aspect-43">
            <Image
              key={current.image}
              src={current.image}
              alt={current.alt}
              fill
              sizes="(max-width: 960px) 100vw, 580px"
              className="qx-photo-img"
            />
          </div>

          <div className="qx-showcase-right">
            <div className="qx-showcase-copy">
              <p className="qx-eyebrow">{current.kicker}</p>
              <h3>{current.title}</h3>
              <p>{current.copy}</p>
              <Link href={current.ctaHref} className="qx-link-arrow">
                {current.ctaLabel} <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div className="qx-glass-panel">
              <div className="qx-glass-top">
                <span className="qx-dot" aria-hidden="true" />
                <span>{current.badge}</span>
              </div>
              <div className="qx-glass-rows">
                {current.rows.map((row) => (
                  <div key={row.label} className="qx-glass-row">
                    <div>
                      <strong>{row.label}</strong>
                      <span>{row.meta}</span>
                    </div>
                    <div className="qx-glass-right">
                      <strong>{row.value}</strong>
                      <em>{row.state}</em>
                    </div>
                  </div>
                ))}
              </div>
              <div className="qx-glass-foot">
                <span>{current.footLeft}</span>
                <strong>{current.footRight}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
