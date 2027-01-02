import Image from "next/image";
import Link from "next/link";
import { LandingBento } from "@/components/landing/LandingBento";
import { LandingContactForm } from "@/components/landing/LandingContactForm";
import { LandingBrandLink } from "@/components/landing/LandingHeader";
import { LandingFooterSessionGate, LandingHeaderGate } from "@/components/landing/LandingSessionGates";
import { LandingShowcase } from "@/components/landing/LandingShowcase";
import {
  CONTACT_NEXT,
  FAQS,
  HOTEL_DEMO,
  HOTEL_POINTS,
  HOTEL_SIGNUP,
  RESTAURANT_DEMO,
  RESTAURANT_POINTS,
  RESTAURANT_SIGNUP,
} from "@/components/landing/landing-content";

const JOURNEY = [
  {
    n: "01",
    title: "Place a bespoke QR",
    text: "Set a brass stand or card at each table and suite. Guests open it instantly in the phone camera—never an app store.",
  },
  {
    n: "02",
    title: "Guests order effortlessly",
    text: "Tables order straight to the kitchen or summon service. Suites unlock Wi-Fi, room service, and requests after OTP verification.",
  },
  {
    n: "03",
    title: "Teams move in sync",
    text: "Kitchen, reception, front desk, housekeeping, and owner dashboards stay composed around one live ledger and GST folio.",
  },
] as const;

export function LandingPage() {
  return (
    <div className="lp">
      <LandingHeaderGate />

      <main>
        {/* ---- Dramatic Obsidian Hero ---- */}
        <section className="qx-hero">
          <div className="qx-wrap">
            <div className="qx-hero-grid">
              <div className="qx-hero-left">
                <div>
                  <p className="qx-eyebrow">Fine Dining &amp; Boutique Stays</p>
                  <h1>
                    Every table. Every suite.
                    <em>One seamless scan.</em>
                  </h1>
                  <p className="qx-hero-lead">
                    Refined QR dining and private in-room concierge for boutique restaurants and hotels. Guests order from
                    their phone while your kitchen, front desk, and housekeeping move effortlessly in sync.
                  </p>
                  <div className="qx-hero-actions">
                    <Link href={RESTAURANT_DEMO} className="qx-btn-primary">
                      Try restaurant demo <span aria-hidden="true">→</span>
                    </Link>
                    <Link href={HOTEL_DEMO} className="qx-hero-text-cta">
                      Explore hotel suite demo <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </div>
                <div className="qx-hero-proof" aria-label="Highlights">
                  <span>Instant browser QR</span>
                  <span>OTP suite lock</span>
                  <span>GST folio ready</span>
                </div>
              </div>

              <div className="qx-hero-stage">
                <div className="qx-hero-arch">
                  <Image
                    src="/landing/hero-suite.jpg"
                    alt="Twilight interior of a luxury boutique hotel lounge with brass lighting"
                    fill
                    priority
                    sizes="(max-width: 900px) 100vw, 470px"
                    className="qx-photo-img"
                  />
                </div>
                <div className="qx-hero-concierge" aria-hidden="true">
                  <div className="qx-hero-concierge-top">
                    <span className="qx-dot" />
                    <span>Live Concierge · Suite 204</span>
                  </div>
                  <strong>Ginger masala chai &amp; towels</strong>
                  <p>Kitchen notified · Folio updated · ~8 min</p>
                </div>
              </div>
            </div>

            <div className="qx-whisper-bar" aria-label="Highlights">
              <span>No guest app</span>
              <span>Table &amp; Suite QR</span>
              <span>OTP-Locked Privacy</span>
              <span>Live Kitchen Board</span>
              <span>GST Folio Ready</span>
            </div>
          </div>
        </section>

        {/* ---- Chapter I: Interactive Showcase ---- */}
        <LandingShowcase />

        {/* ---- Chapter II: Restaurant Split ---- */}
        <section id="restaurant" className="qx-chapter qx-champagne">
          <div className="qx-wrap qx-split">
            <div className="qx-split-media">
              <div className="qx-photo-frame qx-aspect-43">
                <Image
                  src="/landing/restaurant-interior.jpg"
                  alt="Intimate five-star contemporary Indian restaurant interior with emerald velvet banquettes"
                  fill
                  sizes="(max-width: 900px) 100vw, 560px"
                  className="qx-photo-img"
                />
              </div>
            </div>
            <div>
              <p className="qx-eyebrow">I · Restaurant</p>
              <h2 className="qx-display">
                The table orders. <em>The room stays calm.</em>
              </h2>
              <ul className="qx-list">
                {RESTAURANT_POINTS.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <div className="qx-split-actions">
                <Link href={RESTAURANT_DEMO} className="qx-btn-primary qx-btn-dark">
                  Open menu demo
                </Link>
                <Link href={RESTAURANT_SIGNUP} className="lp-btn qx-btn-ghost lp-guest-action">
                  Create restaurant account
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ---- Chapter III: Hotel Split ---- */}
        <section id="hotel" className="qx-chapter qx-ivory">
          <div className="qx-wrap qx-split is-reverse">
            <div className="qx-split-media">
              <div className="qx-photo-frame qx-aspect-43">
                <Image
                  src="/landing/hotel-lounge.jpg"
                  alt="Sunlit luxury boutique hotel suite lounge with linen sofa and brass tea tray"
                  fill
                  sizes="(max-width: 900px) 100vw, 560px"
                  className="qx-photo-img"
                />
              </div>
            </div>
            <div>
              <p className="qx-eyebrow">II · Hotel &amp; Suites</p>
              <h2 className="qx-display">
                Private suite QR, <em>discreetly protected.</em>
              </h2>
              <ul className="qx-list">
                {HOTEL_POINTS.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <div className="qx-split-actions">
                <Link href={HOTEL_DEMO} className="qx-btn-primary qx-btn-dark">
                  Open suite demo
                </Link>
                <Link href={HOTEL_SIGNUP} className="lp-btn qx-btn-ghost lp-guest-action">
                  Create hotel account
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ---- Chapter IV: Dark Journey Timeline ---- */}
        <section id="how" className="qx-chapter qx-dark">
          <div className="qx-wrap">
            <p className="qx-eyebrow">How It Works</p>
            <h2 className="qx-display">
              From the first scan to <em>the closed folio.</em>
            </h2>
            <div className="qx-timeline">
              {JOURNEY.map((step) => (
                <article key={step.n} className="qx-step">
                  <span className="qx-step-num">{step.n}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---- Chapter V: Crafted Capabilities Bento ---- */}
        <LandingBento />

        {/* ---- Chapter VI: Isolated Live Demos ---- */}
        <section className="qx-chapter qx-dark">
          <div className="qx-wrap">
            <div className="qx-section-head">
              <div>
                <p className="qx-eyebrow">Private Sandbox</p>
                <h2 className="qx-display">
                  Experience it live, <em>before signing up.</em>
                </h2>
              </div>
            </div>

            <div className="qx-demo-grid">
              <article className="qx-demo-card">
                <div className="qx-photo-frame qx-aspect-1610">
                  <Image
                    src="/landing/brass-table.jpg"
                    alt="Brushed brass tabletop QR card stand on dark green marble"
                    fill
                    loading="eager"
                    sizes="(max-width: 900px) 100vw, 560px"
                    className="qx-photo-img"
                  />
                </div>
                <div className="qx-demo-body">
                  <p className="qx-eyebrow">Live Restaurant Demo</p>
                  <h3>QorMenu Restaurant</h3>
                  <p>Browse curated dishes, filter veg/non-veg, send table service calls, and track a sample kitchen ticket.</p>
                  <Link href={RESTAURANT_DEMO} className="qx-btn-primary">
                    Open restaurant demo
                  </Link>
                </div>
              </article>

              <article className="qx-demo-card">
                <div className="qx-photo-frame qx-aspect-1610">
                  <Image
                    src="/landing/hotel-turndown.jpg"
                    alt="Warm evening turndown in a five-star hotel suite with brass bedside lamp"
                    fill
                    loading="eager"
                    sizes="(max-width: 900px) 100vw, 560px"
                    className="qx-photo-img"
                  />
                </div>
                <div className="qx-demo-body">
                  <p className="qx-eyebrow">Live Hotel Room Demo</p>
                  <h3>QorMenu Hotel</h3>
                  <p>Preview Room 204 with Wi-Fi copy, room service tray, housekeeping requests, live stay folio, and OTP lock.</p>
                  <Link href={HOTEL_DEMO} className="qx-btn-primary">
                    Open hotel demo
                  </Link>
                </div>
              </article>
            </div>

            <p className="qx-demo-reassure">Sample data only · Zero database access · Isolated per browser session</p>
          </div>
        </section>

        {/* ---- Chapter VII: Hairline Editorial FAQ ---- */}
        <section id="faq" className="qx-chapter qx-ivory">
          <div className="qx-wrap qx-faq-grid">
            <div className="qx-sticky-intro">
              <p className="qx-eyebrow">Questions</p>
              <h2 className="qx-display">
                Clear answers, <em>before you begin.</em>
              </h2>
              <p className="qx-section-note" style={{ marginTop: 18 }}>
                Everything runs directly in the browser on phones, tablets, and front-desk laptops.
              </p>
            </div>
            <div className="qx-faq-list">
              {FAQS.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---- Chapter VIII: Concierge Contact ---- */}
        <section id="contact" className="qx-chapter qx-champagne">
          <div className="qx-wrap qx-contact-grid">
            <div className="qx-sticky-intro">
              <p className="qx-eyebrow">Private Inquiry</p>
              <h2 className="qx-display">
                Tell us about your <em>tables or suites.</em>
              </h2>
              <p className="qx-section-note" style={{ marginTop: 16 }}>
                Write once. We reply with the exact next step for your restaurant, boutique hotel, or both.
              </p>
              <ol className="qx-contact-steps">
                {CONTACT_NEXT.map((step) => (
                  <li key={step.n}>
                    <span>{step.n}</span>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <LandingContactForm />
          </div>
        </section>
      </main>

      {/* ---- Monumental Obsidian Footer ---- */}
      <footer className="qx-footer">
        <p className="qx-watermark" aria-hidden="true">QorMenu</p>
        <div className="qx-wrap">
          <div className="qx-footer-inner">
            <div className="qx-footer-brand">
              <LandingBrandLink />
              <p className="qx-footer-tagline">
                Effortless QR dining and discreet in-room hospitality—crafted for modern restaurants and boutique hotels.
              </p>
              <Link href={RESTAURANT_DEMO} className="qx-footer-cta">
                Try live demo <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="qx-footer-cols">
              <nav aria-label="Explore">
                <p>Explore</p>
                <a href="#how">How it works</a>
                <Link href={RESTAURANT_DEMO}>Restaurant demo</Link>
                <Link href={HOTEL_DEMO}>Hotel room demo</Link>
                <a href="#contact">Contact</a>
              </nav>
              <nav aria-label="Accounts">
                <p>Accounts</p>
                <Link href={RESTAURANT_SIGNUP} className="lp-guest-action">Restaurant signup</Link>
                <Link href={HOTEL_SIGNUP} className="lp-guest-action">Hotel signup</Link>
                <LandingFooterSessionGate />
              </nav>
            </div>
          </div>
          <div className="qx-footer-bottom">
            <span>© 2027 QorMenu. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
