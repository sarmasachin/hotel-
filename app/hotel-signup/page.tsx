import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { HotelOwnerSignupForm } from "@/components/hotel/HotelOwnerSignupForm";
import { readLandingSessionUser } from "@/lib/landing-session-server";
import { staffHomePath } from "@/lib/paths";
import "../login-luxe.css";

export const metadata: Metadata = {
  title: "Create hotel account",
  description: "Create a hotel owner account and first hotel.",
};

export const instant = false;

export default async function Page() {
  const initialUser = await readLandingSessionUser();
  if (initialUser) {
    redirect(staffHomePath(initialUser.role, initialUser.slug, initialUser.venue || "restaurant"));
  }
  return (
    <AuthShell venue="hotel" fit initialUser={null}>
      <HotelOwnerSignupForm />
    </AuthShell>
  );
}
