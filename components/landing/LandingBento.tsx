import type { ReactNode } from "react";

type BentoItem = {
  title: string;
  tag: string;
  text: string;
  status: string;
  span?: "wide" | "tall";
  icon: ReactNode;
};

const ICON_PROPS = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.45,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const ITEMS: BentoItem[] = [
  {
    title: "Live editorial QR menu",
    tag: "Dining & Suites",
    text: "Crisp photos, dietary marks, categories, and instant sold-out control synced straight from the owner desk.",
    status: "14 dishes · Instant sync",
    span: "wide",
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="4" y="4" width="6" height="6" rx="1" />
        <rect x="14" y="4" width="6" height="6" rx="1" />
        <rect x="4" y="14" width="6" height="6" rx="1" />
        <path d="M14 14h2v2h-2zM18 14h2v6h-6v-2" />
      </svg>
    ),
  },
  {
    title: "Stay-locked suite privacy",
    tag: "Security",
    text: "Wi-Fi passwords, private orders, and requests remain hidden until a guest completes OTP check-in verification.",
    status: "OTP Verified",
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
    ),
  },
  {
    title: "Kitchen & room-service tickets",
    tag: "Operations",
    text: "Every table and suite order lands immediately on the right live board with audible alerts and stage tracking.",
    status: "Received → Ready → Served",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M5 17h14M7 17a5 5 0 0 1 10 0M12 7v2M9 4h6" />
      </svg>
    ),
  },
  {
    title: "Unified GST stay folio",
    tag: "Billing",
    text: "Room nights, room service, advances, and extras settle neatly onto one printable PDF invoice and WhatsApp bill.",
    status: "PDF & GST Ready",
    span: "wide",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M6 3h9l3 3v15l-3-1.5L12 21l-3-1.5L6 21V3Z" />
        <path d="M9 10h6M9 14h4" />
      </svg>
    ),
  },
  {
    title: "One-tap table service",
    tag: "Floor",
    text: "Guests call a waiter, ask for water, or request the bill without stepping away from their conversation.",
    status: "Table 12 · Dispatched",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M18 16a6 6 0 0 0-12 0M3 16h18M12 7v3" />
      </svg>
    ),
  },
  {
    title: "Staff-verified UPI payments",
    tag: "Trust",
    text: "Guests share UPI claims calmly while reception keeps final confirmation authority—never spoofed by a phone.",
    status: "Reception confirmed",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3Z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
    ),
  },
  {
    title: "Table reservations",
    tag: "Host Desk",
    text: "Accept booking requests straight from the menu link and keep tonight’s floor plan effortlessly coordinated.",
    status: "Evening service open",
    span: "wide",
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="4" y="6" width="16" height="14" rx="2" />
        <path d="M8 3v4M16 3v4M4 10h16" />
      </svg>
    ),
  },
  {
    title: "Housekeeping turns",
    tag: "Suites",
    text: "Dirty, cleaning, and ready room states plus guest towel or laundry notes stay clear across every floor.",
    status: "Room 204 · Ready",
    span: "wide",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3Z" />
        <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
      </svg>
    ),
  },
];

export function LandingBento() {
  return (
    <section id="platform" className="qx-chapter qx-ivory">
      <div className="qx-wrap">
        <div className="qx-section-head">
          <div>
            <p className="qx-eyebrow">Crafted Capabilities</p>
            <h2 className="qx-display">
              Built for a real shift, <em>refined to the pixel.</em>
            </h2>
          </div>
          <p className="qx-section-note">
            Every workflow replaces paper chits, shouted tickets, and awkward apps with effortless precision.
          </p>
        </div>

        <div className="qx-bento">
          {ITEMS.map((item) => (
            <article key={item.title} className={`qx-bento-card ${item.span === "wide" ? "is-wide" : ""}`}>
              <div className="qx-bento-top">
                <span className="qx-icon-box">{item.icon}</span>
                <span className="qx-bento-tag">{item.tag}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <div className="qx-bento-status">
                <span className="qx-dot" aria-hidden="true" />
                <span>{item.status}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
