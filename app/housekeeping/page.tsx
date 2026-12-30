import { Suspense } from "react";
import type { Metadata } from "next";
import { HousekeepingBoard } from "@/components/hotel/HousekeepingBoard";
import { getDemoHotelMeta } from "@/lib/hotel-store";

type RouteProps = {
  searchParams: Promise<{ slug?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Housekeeping",
  description: "Room cleaning status and guest room requests.",
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="hotel-housekeeping min-h-dvh" />}>
      <HousekeepingRoute {...props} />
    </Suspense>
  );
}

async function HousekeepingRoute({ searchParams }: RouteProps) {
  const query = await searchParams;
  const raw = Array.isArray(query.slug) ? query.slug[0] : query.slug;
  const slug = (raw?.trim() || "himalayan-roost").toLowerCase();
  if (!getDemoHotelMeta(slug)) {
    return (
      <div className="hotel-housekeeping min-h-dvh px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Hotel not found</h1>
        <p className="mt-2 text-sm text-neutral-600">Check the housekeeping link and try again.</p>
      </div>
    );
  }
  return <HousekeepingBoard slug={slug} />;
}
