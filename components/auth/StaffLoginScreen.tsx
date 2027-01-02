"use client";

import { useState } from "react";
import { LoginLuxeShell } from "@/components/auth/LoginLuxeShell";
import { StaffLogin } from "@/components/staff/StaffLogin";
import type { LandingSessionUser } from "@/components/landing/landing-session";

export function StaffLoginScreen({
  defaultVenue = "restaurant",
  nextPath,
  initialUser = null,
}: {
  defaultVenue?: "restaurant" | "hotel";
  nextPath?: string;
  initialUser?: LandingSessionUser | null;
}) {
  const [venue, setVenue] = useState<"restaurant" | "hotel">(defaultVenue);
  return (
    <LoginLuxeShell venue={venue} initialUser={initialUser}>
      <StaffLogin defaultSlug="annapurna" defaultVenue={defaultVenue} venue={venue} nextPath={nextPath} onVenueChange={setVenue} />
    </LoginLuxeShell>
  );
}
