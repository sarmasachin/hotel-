import type { Metadata } from "next";
import { RestaurantDemoClient } from "@/components/demo/RestaurantDemoClient";
import "../demo.css";

export const metadata: Metadata = {
  title: "QorMenu Restaurant — Live QR Menu Demo",
  description: "Try the interactive QorMenu Restaurant table QR menu demo with sample dishes and live order tracking.",
};

export default function Page() {
  return <RestaurantDemoClient />;
}
