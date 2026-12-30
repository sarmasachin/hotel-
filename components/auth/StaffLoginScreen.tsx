"use client";

import { useState } from "react";
import { LoginLuxeShell } from "@/components/auth/LoginLuxeShell";
import { StaffLogin } from "@/components/staff/StaffLogin";

export function StaffLoginScreen({
  defaultVenue = "restaurant",
}: {
  defaultVenue?: "restaurant" | "hotel";
}) {
  const [venue, setVenue] = useState<"restaurant" | "hotel">(defaultVenue);
  return (
    <LoginLuxeShell venue={venue}>
      <StaffLogin defaultSlug="annapurna" defaultVenue={defaultVenue} venue={venue} onVenueChange={setVenue} />
    </LoginLuxeShell>
  );
}
