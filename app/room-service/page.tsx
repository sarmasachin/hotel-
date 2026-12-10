import { Suspense } from "react";
import type { Metadata } from "next";
import { RoomServiceBoard } from "@/components/hotel/RoomServiceBoard";
import { getDemoHotelMeta } from "@/lib/demo-hotel";

type RouteProps = {
  searchParams: Promise<{ slug?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Room service",
  description: "Live in-room order board for hotel kitchen staff.",
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-white" />}>
      <RoomServiceRoute {...props} />
    </Suspense>
  );
}

async function RoomServiceRoute({ searchParams }: RouteProps) {
  const query = await searchParams;
  const raw = Array.isArray(query.slug) ? query.slug[0] : query.slug;
  const slug = (raw?.trim() || "himalayan-roost").toLowerCase();
  if (!getDemoHotelMeta(slug)) {
    return (
      <div className="min-h-dvh bg-white px-6 py-16 text-center text-neutral-900">
        <h1 className="text-2xl font-semibold tracking-tight">Hotel not found</h1>
        <p className="mt-2 text-sm text-neutral-600">Check the room service link and try again.</p>
      </div>
    );
  }
  return <RoomServiceBoard slug={slug} />;
}
