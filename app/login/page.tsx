import { Suspense } from "react";
import type { Metadata } from "next";
import { StaffLoginScreen } from "@/components/auth/StaffLoginScreen";
import { readLandingSessionUser } from "@/lib/landing-session-server";
import "../login-luxe.css";
import "../auth-float.css";

export const metadata: Metadata = {
  title: "Staff login",
  description: "Sign in for restaurant or hotel staff boards.",
};

type RouteProps = {
  searchParams: Promise<{ venue?: string | string[] }>;
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#0b1612]" />}>
      <LoginRoute {...props} />
    </Suspense>
  );
}

async function LoginRoute({ searchParams }: RouteProps) {
  const query = await searchParams;
  const raw = Array.isArray(query.venue) ? query.venue[0] : query.venue;
  const defaultVenue = raw === "hotel" ? "hotel" : "restaurant";
  const initialUser = await readLandingSessionUser();
  return <StaffLoginScreen key={defaultVenue} defaultVenue={defaultVenue} initialUser={initialUser} />;
}
