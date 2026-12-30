import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { HotelOwnerSignupForm } from "@/components/hotel/HotelOwnerSignupForm";
import { readLandingSessionUser } from "@/lib/landing-session-server";
import "../login-luxe.css";

export const metadata: Metadata = {
  title: "Create hotel account",
  description: "Create a hotel owner account and first hotel.",
};

async function HotelSignupPage() {
  const initialUser = await readLandingSessionUser();
  return (
    <AuthShell venue="hotel" fit initialUser={initialUser}>
      <HotelOwnerSignupForm />
    </AuthShell>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <AuthShell venue="hotel" fit sessionPending>
          <HotelOwnerSignupForm />
        </AuthShell>
      }
    >
      <HotelSignupPage />
    </Suspense>
  );
}
