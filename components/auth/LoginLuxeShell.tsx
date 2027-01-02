import type { ReactNode } from "react";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import Image from "next/image";
import { LandingHeader } from "@/components/landing/LandingHeader";
import type { LandingSessionUser } from "@/components/landing/landing-session";
import "@/app/landing-core.css";

const luxurySerif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-luxury-serif",
});

const luxurySans = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-luxury-sans",
});

export function LoginLuxeShell({
  venue,
  mode = "login",
  initialUser = null,
  sessionPending = false,
  children,
}: {
  venue: "restaurant" | "hotel";
  mode?: "login" | "register";
  initialUser?: LandingSessionUser | null;
  sessionPending?: boolean;
  children: ReactNode;
}) {
  const isHotel = venue === "hotel";
  const photoSrc = isHotel ? "/landing/hotel-suite.jpg" : "/landing/restaurant-interior.jpg";
  const photoAlt = isHotel
    ? "Sunlit luxury boutique hotel suite"
    : "Intimate fine-dining restaurant interior";

  return (
    <div
      className={`${luxurySerif.variable} ${luxurySans.variable} ${
        mode === "register" ? "luxe luxe-register" : "luxe"
      }`}
    >
      <LandingHeader initialUser={initialUser} sessionPending={sessionPending} />
      <div className="luxe-body">
        <aside className="luxe-visual">
          <div className="luxe-photo">
            <Image
              src={photoSrc}
              alt={photoAlt}
              fill
              priority
              sizes="(max-width: 900px) 100vw, 50vw"
            />
            <div className="luxe-photo-badge" aria-hidden="true">
              <span className="luxe-photo-dot" />
              <span>{isHotel ? "QorMenu · Hotel Suite Portal" : "QorMenu · Dining Portal"}</span>
            </div>
          </div>
        </aside>
        <main className="luxe-panel">
          <div className="luxe-card">{children}</div>
        </main>
      </div>
    </div>
  );
}
