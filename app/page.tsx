import type { Metadata } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { LandingPage } from "@/components/landing/LandingPage";
import "./landing-core.css";
import "./landing-sections.css";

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

export const metadata: Metadata = {
  title: "QorMenu — Luxury QR dining & hotel suite concierge",
  description:
    "Refined QR menus for restaurant tables and OTP-protected guest concierge for boutique hotel suites. Live kitchen, front desk, housekeeping, and GST folios.",
};

export default function Home() {
  return (
    <div className={`${luxurySerif.variable} ${luxurySans.variable}`}>
      <LandingPage />
    </div>
  );
}
