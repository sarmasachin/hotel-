import type { ReactNode } from "react";
import { LoginLuxeShell } from "@/components/auth/LoginLuxeShell";
import "@/app/login-luxe.css";
import "@/app/auth-register.css";
import "@/app/auth-float.css";

export function AuthShell({
  venue,
  children,
}: {
  venue: "restaurant" | "hotel";
  fit?: boolean;
  children: ReactNode;
}) {
  return (
    <LoginLuxeShell venue={venue} mode="register">
      {children}
    </LoginLuxeShell>
  );
}
