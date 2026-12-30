import type { ReactNode } from "react";
import { Fraunces, Manrope } from "next/font/google";
import "./front-desk.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-hotel-display",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-hotel-sans",
});

export default function FrontDeskLayout({ children }: { children: ReactNode }) {
  return <div className={`${display.variable} ${sans.variable} min-h-dvh`}>{children}</div>;
}
