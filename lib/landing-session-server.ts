import { cache } from "react";
import { io } from "next/cache";
import { cookies, headers } from "next/headers";
import type { LandingSessionUser } from "@/components/landing/landing-session";
import { clientKeyFromRequest } from "@/lib/hotel-rate-limit";
import { getStaffSessionCookieName, readStaffSession } from "@/lib/staff-auth";

export const readLandingSessionUser = cache(async (): Promise<LandingSessionUser | null> => {
  const jar = await cookies();
  const hdrs = await headers();
  await io();
  const request = new Request("http://localhost", { headers: hdrs });
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: clientKeyFromRequest(request),
    userAgent: hdrs.get("user-agent")?.slice(0, 300) || "unknown",
    touch: false,
  });
  if (!session?.email || !session.role || !session.slug) return null;
  return {
    email: session.email,
    name: session.name,
    role: session.role,
    slug: session.slug,
    venue: session.venue || "restaurant",
  };
});
