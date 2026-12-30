import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";
import "./landing.css";

export const metadata: Metadata = {
  title: "QorMenu — QR menu for tables and hotel rooms",
  description:
    "Guests scan a table or room QR, order from the phone, and staff run kitchen, reception, front desk, and housekeeping from live boards.",
};

export default function Home() {
  return <LandingPage />;
}
