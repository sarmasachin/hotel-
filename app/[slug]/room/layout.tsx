import { Fraunces, Manrope } from "next/font/google";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-hotel-display",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-hotel-sans",
});

export default function RoomLayout({ children }: LayoutProps<"/[slug]/room">) {
  return <div className={`${display.variable} ${sans.variable}`}>{children}</div>;
}
