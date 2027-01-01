import type { ReactNode } from "react";
import { Fraunces, Manrope } from "next/font/google";
import "./hotel-owner-admin.css";
import "./hotel-owner-sheet.css";
import "./hotel-owner-bookings.css";
import "./hotel-owner-rooms.css";
import "./hotel-owner-dashboard.css";
import "./hotel-owner-analytics.css";
import "./hotel-owner-orders.css";
import "./hotel-owner-menu.css";
import "./hotel-owner-requests.css";
import "./hotel-owner-feedback.css";
import "./hotel-owner-plan.css";
import "./hotel-owner-mobile.css";
import "./hotel-owner-luxe.css";
import "./hotel-owner-bills.css";
import "./hotel-owner-header.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-hotel-display",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-hotel-sans",
});

export default function HotelOwnerLayout({ children }: { children: ReactNode }) {
  return <div className={`${display.variable} ${sans.variable} min-h-dvh`}>{children}</div>;
}
