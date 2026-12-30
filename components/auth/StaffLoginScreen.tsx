"use client";

import { useState } from "react";
import { LoginLuxeShell } from "@/components/auth/LoginLuxeShell";
import { StaffLogin } from "@/components/staff/StaffLogin";
import type { LandingSessionUser } from "@/components/landing/landing-session";

export function StaffLoginScreen({
  defaultVenue = "restaurant",
  initialUser = null,
}: {
  defaultVenue?: "restaurant" | "hotel";
  initialUser?: LandingSessionUser | null;
}) {
  const [venue, setVenue] = useState<"restaurant" | "hotel">(defaultVenue);
  return (
    <LoginLuxeShell venue={venue} initialUser={initialUser}>
      <StaffLogin defaultSlug="annapurna" defaultVenue={defaultVenue} venue={venue} onVenueChange={setVenue} />
    </LoginLuxeShell>
  );
}
