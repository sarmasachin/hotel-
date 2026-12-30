import Image from "next/image";
import Link from "next/link";
import { LandingContactForm } from "@/components/landing/LandingContactForm";
import { LandingFooterSessionGate, LandingHeaderGate } from "@/components/landing/LandingSessionGates";
import {
  CONTACT_NEXT,
  DEMO_CARDS,
  DISHES,
  FAQS,
  FEATURES,
  HOTEL_DEMO,
  HOTEL_POINTS,
  HOTEL_SIGNUP,
  LANDING_BRAND,
  RESTAURANT_DEMO,
  RESTAURANT_POINTS,
  RESTAURANT_SIGNUP,
  ROLES,
  STEPS,
} from "@/components/landing/landing-content";

function CardPhoto({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="lp-card-photo">
      <Image src={src} alt={alt} fill sizes="(max-width: 900px) 100vw, 280px" />
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="lp">
      <LandingHeaderGate />
      <main>
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-grid">
            <div>
              <p className="lp-kicker">Restaurant tables and hotel rooms</p>
              <h1>Every table. Every room. One scan.</h1>
              <p className="lp-lead">
                Guests open the menu on their phone, order, and ask for help. Your kitchen, reception, front desk, and
                housekeeping see it on the board they already use.
              </p>
              <div className="lp-hero-actions">
                <Link href={HOTEL_DEMO} className="lp-btn">
                  Open room menu
                </Link>
              </div>
              <ul className="lp-pills">
                <li>No guest app</li>
                <li>Table QR and room QR</li>
                <li>Live kitchen board</li>
                <li>Stay bill with GST</li>
              </ul>
            </div>
            <div className="lp-hero-visual">
              <div className="lp-photo lp-photo-main">
                <Image
                  src="/hotel/room-hero.jpg"
                  alt="Hotel room ready for a guest stay"
                  fill
                  preload
                  sizes="(max-width: 900px) 100vw, 520px"
                />
              </div>
              <div className="lp-phone" aria-hidden="true">
                <p className="lp-phone-kicker">Table 12 · Dine-in</p>
                <strong>Scan. Order. Track.</strong>
                <div className="lp-phone-row">
                  <Image src="/menu/paneer-tikka.jpg" alt="" width={56} height={56} />
                  <span>Paneer tikka</span>
                </div>
                <div className="lp-phone-row">
                  <Image src="/menu/butter-naan.jpg" alt="" width={56} height={56} />
                  <span>Butter naan</span>
                </div>
                <p className="lp-phone-foot">Kitchen sees the ticket</p>
              </div>
              <div className="lp-photo lp-photo-dish">
                <Image src="/menu/veg-thali.jpg" alt="Vegetarian thali from the live menu" fill sizes="220px" />
              </div>
            </div>
          </div>
        </section>

        <section className="lp-strip" aria-label="Menu photos">
          <div className="lp-wrap lp-strip-grid">
            {DISHES.map((dish) => (
              <figure key={dish.src}>
                <div className="lp-photo">
                  <Image src={dish.src} alt={dish.alt} fill sizes="180px" />
                </div>
                <figcaption>{dish.name}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section id="restaurant" className="lp-section">
          <div className="lp-wrap lp-split">
            <div className="lp-photo lp-photo-tall">
              <Image
                src="/menu/chicken-curry.jpg"
                alt="Chicken curry served from the restaurant menu"
                fill
                sizes="(max-width: 900px) 100vw, 480px"
              />
            </div>
            <div>
              <p className="lp-kicker">Restaurant</p>
              <h2>The table orders. The kitchen cooks. Reception closes the bill.</h2>
              <ul className="lp-points">
                {RESTAURANT_POINTS.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <div className="lp-hero-actions">
                <Link href={HOTEL_DEMO} className="lp-btn">
                  See the menu
                </Link>
                <Link href={RESTAURANT_SIGNUP} className="lp-btn lp-btn-ghost">
                  Create restaurant account
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section id="hotel" className="lp-section lp-section-alt">
          <div className="lp-wrap lp-split lp-split-reverse">
            <div>
              <p className="lp-kicker">Hotel</p>
              <h2>The room QR stays locked until the stay is verified.</h2>
              <ul className="lp-points">
                {HOTEL_POINTS.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <div className="lp-hero-actions">
                <Link href={HOTEL_DEMO} className="lp-btn">
                  See the room QR
                </Link>
                <Link href={HOTEL_SIGNUP} className="lp-btn lp-btn-ghost">
                  Create hotel account
                </Link>
              </div>
            </div>
            <div className="lp-photo lp-photo-tall">
              <Image
                src="/hotel/room-hero.jpg"
                alt="Boutique hotel room used for the stay demo"
                fill
                sizes="(max-width: 900px) 100vw, 480px"
              />
            </div>
          </div>
        </section>

        <section id="how" className="lp-section">
          <div className="lp-wrap">
            <p className="lp-kicker">How it works</p>
            <h2>From the first scan to the closed bill.</h2>
            <div className="lp-steps">
              {STEPS.map((step) => (
                <article key={step.n}>
                  <CardPhoto src={step.image} alt={step.alt} />
                  <span>{step.n}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section lp-section-alt">
          <div className="lp-wrap">
            <p className="lp-kicker">Who uses it</p>
            <h2>Guest, staff, and owner each get a clear screen.</h2>
            <div className="lp-roles">
              {ROLES.map((role) => (
                <article key={role.title}>
                  <CardPhoto src={role.image} alt={role.alt} />
                  <h3>{role.title}</h3>
                  <p>{role.text}</p>
                  <ul>
                    {role.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="lp-section">
          <div className="lp-wrap">
            <p className="lp-kicker">What is already in the product</p>
            <h2>Built for a real shift, not a brochure.</h2>
            <div className="lp-features">
              {FEATURES.map((feature) => (
                <article key={feature.title}>
                  <CardPhoto src={feature.image} alt={feature.alt} />
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section lp-demo">
          <div className="lp-wrap lp-demo-grid">
            <article>
              <CardPhoto src={DEMO_CARDS[0].image} alt={DEMO_CARDS[0].alt} />
              <p className="lp-kicker">Live menu</p>
              <h2>Open The Himalayan Roost menu.</h2>
              <p>Open the sample room, verify check-in, and order from the room menu.</p>
              <Link href={HOTEL_DEMO} className="lp-btn">
                Open room menu
              </Link>
            </article>
            <article>
              <CardPhoto src={DEMO_CARDS[1].image} alt={DEMO_CARDS[1].alt} />
              <p className="lp-kicker">Live hotel room</p>
              <h2>Open a sample room QR.</h2>
              <p>The sample room has an active stay. Verify check-in to open Wi-Fi, room service, and requests.</p>
              <Link href={HOTEL_DEMO} className="lp-btn lp-btn-light">
                Open room QR
              </Link>
            </article>
          </div>
        </section>

        <section id="faq" className="lp-section">
          <div className="lp-wrap lp-faq">
            <div>
              <p className="lp-kicker">Questions</p>
              <h2>Straight answers before you try the demo.</h2>
              <div className="lp-faq-photo">
                <Image
                  src="/hotel/room-hero.jpg"
                  alt="Hotel room beside the guest questions"
                  fill
                  sizes="(max-width: 900px) 100vw, 420px"
                />
              </div>
            </div>
            <div>
              {FAQS.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="lp-section lp-section-alt lp-contact">
          <div className="lp-wrap lp-contact-grid">
            <div>
              <p className="lp-kicker">Contact</p>
              <h2>Tell us about your tables or rooms.</h2>
              <p className="lp-contact-lead">
                Write once. We reply with the next step for your restaurant, hotel, or both.
              </p>
              <ol className="lp-contact-next">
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
      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-inner">
          <div className="lp-footer-brand">
            <Link href="/" className="lp-brand">
              <img className="lp-mark" src="/qormenu-mark.svg" alt="" width={40} height={40} />
              {LANDING_BRAND}
            </Link>
            <p>QR ordering for restaurant tables and hotel rooms.</p>
          </div>
          <div className="lp-footer-cols">
            <nav aria-label="Explore">
              <p>Explore</p>
              <a href="#contact">Contact</a>
              <Link href={RESTAURANT_DEMO}>Restaurant demo</Link>
              <Link href={HOTEL_DEMO}>Hotel room demo</Link>
            </nav>
            <nav aria-label="Accounts">
              <p>Accounts</p>
              <Link href={RESTAURANT_SIGNUP}>Restaurant signup</Link>
              <Link href={HOTEL_SIGNUP}>Hotel signup</Link>
              <LandingFooterSessionGate />
            </nav>
          </div>
        </div>
        <div className="lp-wrap lp-footer-bottom">
          <p>© 2026 QorMenu. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
