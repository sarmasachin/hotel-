import type { ReactNode } from "react";
import { LoginLuxeShell } from "@/components/auth/LoginLuxeShell";
import type { LandingSessionUser } from "@/components/landing/landing-session";
import "@/app/login-luxe.css";
import "@/app/auth-register.css";
import "@/app/auth-float.css";

export function AuthShell({
  venue,
  initialUser = null,
  sessionPending = false,
  children,
}: {
  venue: "restaurant" | "hotel";
  fit?: boolean;
  initialUser?: LandingSessionUser | null;
  sessionPending?: boolean;
  children: ReactNode;
}) {
  return (
    <LoginLuxeShell venue={venue} mode="register" initialUser={initialUser} sessionPending={sessionPending}>
      {children}
    </LoginLuxeShell>
  );
}
