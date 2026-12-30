import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { RestaurantSignupForm } from "@/components/restaurant/RestaurantSignupForm";
import { readLandingSessionUser } from "@/lib/landing-session-server";
import "../login-luxe.css";

export const metadata: Metadata = {
  title: "Create restaurant account",
  description: "Create a restaurant owner account, menu link, and staff logins.",
};

async function RestaurantSignupPage() {
  const initialUser = await readLandingSessionUser();
  return (
    <AuthShell venue="restaurant" fit initialUser={initialUser}>
      <RestaurantSignupForm />
    </AuthShell>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <AuthShell venue="restaurant" fit sessionPending>
          <RestaurantSignupForm />
        </AuthShell>
      }
    >
      <RestaurantSignupPage />
    </Suspense>
  );
}
