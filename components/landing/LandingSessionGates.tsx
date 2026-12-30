import { Suspense } from "react";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingSessionLinks } from "@/components/landing/LandingSessionLinks";
import { readLandingSessionUser } from "@/lib/landing-session-server";

async function LandingHeaderWithSession() {
  const initialUser = await readLandingSessionUser();
  return <LandingHeader initialUser={initialUser} />;
}

async function LandingFooterWithSession() {
  const initialUser = await readLandingSessionUser();
  return <LandingSessionLinks place="footer" initialUser={initialUser} />;
}

export function LandingHeaderGate() {
  return (
    <Suspense fallback={<LandingHeader />}>
      <LandingHeaderWithSession />
    </Suspense>
  );
}

export function LandingFooterSessionGate() {
  return (
    <Suspense fallback={<LandingSessionLinks place="footer" />}>
      <LandingFooterWithSession />
    </Suspense>
  );
}
