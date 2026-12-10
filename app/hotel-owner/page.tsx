import { Suspense } from "react";
import type { Metadata } from "next";
import { HotelOwnerDashboard } from "@/components/hotel/HotelOwnerDashboard";
import { getDemoHotelMeta } from "@/lib/demo-hotel";

type RouteProps = {
  searchParams: Promise<{ slug?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Hotel admin",
  description: "Full hotel admin — stays, room service orders, room QR, and settings.",
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="hotel-admin min-h-dvh" />}>
      <HotelOwnerRoute {...props} />
    </Suspense>
  );
}

async function HotelOwnerRoute({ searchParams }: RouteProps) {
  const query = await searchParams;
  const raw = Array.isArray(query.slug) ? query.slug[0] : query.slug;
  const slug = (raw?.trim() || "himalayan-roost").toLowerCase();
  if (!getDemoHotelMeta(slug)) {
    return (
      <div className="hotel-admin flex min-h-dvh items-center justify-center px-6 py-16 text-center">
        <div>
          <h1 className="ha-display text-3xl tracking-tight">Hotel not found</h1>
          <p className="mt-2 text-sm text-[color:var(--ha-muted)]">Check the hotel owner link and try again.</p>
        </div>
      </div>
    );
  }
  return <HotelOwnerDashboard slug={slug} />;
}
