import type { Metadata } from "next";
import { HotelDemoClient } from "@/components/demo/HotelDemoClient";
import "../demo.css";

export const metadata: Metadata = {
  title: "QorMenu Hotel — Live Room QR Demo",
  description: "Try the interactive QorMenu Hotel room QR guest hub demo with Wi-Fi, room service, requests, and live stay folio.",
};

export default function Page() {
  return <HotelDemoClient />;
}
