import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { RestaurantSignupForm } from "@/components/restaurant/RestaurantSignupForm";
import "../login-luxe.css";

export const metadata: Metadata = {
  title: "Create restaurant account",
  description: "Create a restaurant owner account, menu link, and staff logins.",
};

export default function Page() {
  return (
    <AuthShell venue="restaurant" fit>
      <RestaurantSignupForm />
    </AuthShell>
  );
}
