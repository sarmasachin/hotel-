import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { HotelOwnerSignupForm } from "@/components/hotel/HotelOwnerSignupForm";
import "../login-luxe.css";

export const metadata: Metadata = {
  title: "Create hotel account",
  description: "Create a hotel owner account and first hotel.",
};

export default function Page() {
  return (
    <AuthShell venue="hotel" fit>
      <HotelOwnerSignupForm />
    </AuthShell>
  );
}
