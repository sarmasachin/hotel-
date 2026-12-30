import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RoomHome } from "@/components/hotel/RoomHome";
import { getDemoHotelPublic } from "@/lib/hotel-store";

type RouteProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ t?: string | string[]; room?: string | string[] }>;
};

function readToken(query: { t?: string | string[]; room?: string | string[] }) {
  // Point 4: ignore ?room= entirely — never treat room number as access
  const raw = Array.isArray(query.t) ? query.t[0] : query.t;
  return raw?.trim() || "";
}

export async function generateMetadata({ params, searchParams }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const query = await searchParams;
  const hotel = getDemoHotelPublic(slug, readToken(query));
  // Fail closed: bad token → generic title, no hotel name hint
  return { title: hotel ? `${hotel.name} room` : "Room not found" };
}

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#0f1419]" />}>
      <RoomRoute {...props} />
    </Suspense>
  );
}

async function RoomRoute({ params, searchParams }: RouteProps) {
  const { slug } = await params;
  const query = await searchParams;
  const hotel = getDemoHotelPublic(slug, readToken(query));
  if (!hotel) notFound();
  return <RoomHome hotel={hotel} />;
}
