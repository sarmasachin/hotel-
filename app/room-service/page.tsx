import { Suspense } from "react";
import type { Metadata } from "next";
import { RoomServiceBoard } from "@/components/hotel/RoomServiceBoard";
import { getDemoHotelMeta } from "@/lib/hotel-store";

type RouteProps = {
  searchParams: Promise<{ slug?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Room service",
  description: "Live in-room order board for hotel kitchen staff.",
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="hotel-front-desk min-h-dvh" />}>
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
      <div className="hotel-front-desk fd-gate">
        <div className="fd-gate-card">
          <h1>Hotel not found</h1>
          <p>Check the room service link and try again.</p>
        </div>
      </div>
    );
  }
  return <RoomServiceBoard slug={slug} />;
}
