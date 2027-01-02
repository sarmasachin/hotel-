import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { RestaurantSignupForm } from "@/components/restaurant/RestaurantSignupForm";
import { readLandingSessionUser } from "@/lib/landing-session-server";
import { staffHomePath } from "@/lib/paths";
import "../login-luxe.css";

export const metadata: Metadata = {
  title: "Create restaurant account",
  description: "Create a restaurant owner account, menu link, and staff logins.",
};

export const instant = false;

export default async function Page() {
  const initialUser = await readLandingSessionUser();
  if (initialUser) {
    redirect(staffHomePath(initialUser.role, initialUser.slug, initialUser.venue || "restaurant"));
  }
  return (
    <AuthShell venue="restaurant" fit initialUser={null}>
      <RestaurantSignupForm />
    </AuthShell>
  );
}
