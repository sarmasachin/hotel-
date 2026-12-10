import type { Metadata } from "next";
import { StaffLogin } from "@/components/staff/StaffLogin";

export const metadata: Metadata = {
  title: "Staff login",
  description: "Sign in for restaurant or hotel staff boards.",
};

export default function Page() {
  return <StaffLogin defaultSlug="annapurna" />;
}
