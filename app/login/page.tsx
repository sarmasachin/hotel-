import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StaffLoginScreen } from "@/components/auth/StaffLoginScreen";
import { readLandingSessionUser } from "@/lib/landing-session-server";
import { staffHomePath } from "@/lib/paths";
import "../login-luxe.css";
import "../auth-float.css";

export const metadata: Metadata = {
  title: "Staff login",
  description: "Sign in for restaurant or hotel staff boards.",
};

export const instant = false;

type RouteProps = {
  searchParams: Promise<{ venue?: string | string[]; next?: string | string[] }>;
};

export default async function Page({ searchParams }: RouteProps) {
  const initialUser = await readLandingSessionUser();
  if (initialUser) {
    redirect(staffHomePath(initialUser.role, initialUser.slug, initialUser.venue || "restaurant"));
  }
  const query = await searchParams;
  const raw = Array.isArray(query.venue) ? query.venue[0] : query.venue;
  const rawNext = Array.isArray(query.next) ? query.next[0] : query.next;
  const defaultVenue = raw === "hotel" ? "hotel" : "restaurant";
  return <StaffLoginScreen key={defaultVenue} defaultVenue={defaultVenue} nextPath={rawNext} initialUser={null} />;
}
