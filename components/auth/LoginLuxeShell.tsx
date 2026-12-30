import type { ReactNode } from "react";
import Image from "next/image";
import { LandingHeader } from "@/components/landing/LandingHeader";
import type { LandingSessionUser } from "@/components/landing/landing-session";
import "@/app/landing.css";

export function LoginLuxeShell({
  venue: _venue,
  mode = "login",
  initialUser = null,
  sessionPending = false,
  children,
}: {
  venue: "restaurant" | "hotel";
  mode?: "login" | "register";
  initialUser?: LandingSessionUser | null;
  sessionPending?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={mode === "register" ? "luxe luxe-register" : "luxe"}>
      <LandingHeader initialUser={initialUser} sessionPending={sessionPending} />
      <div className="luxe-body">
        <aside className="luxe-visual">
          <div className="luxe-photo">
            <Image
              src="/auth/login-luxe-hd.jpg"
              alt="Restaurant dining room"
              fill
              preload
              unoptimized
              sizes="(max-width: 900px) 100vw, 50vw"
            />
          </div>
        </aside>
        <main className="luxe-panel">
          <div className="luxe-card">{children}</div>
        </main>
      </div>
    </div>
  );
}
