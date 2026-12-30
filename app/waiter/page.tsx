import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { io } from "next/cache";
import { WaiterBoard } from "@/components/waiter/WaiterBoard";
import { getDemoRestaurant } from "@/lib/demo-menu";

type RouteProps = {
  searchParams: Promise<{ slug?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Waiter screen",
  description: "Take table orders and send them to the kitchen.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f4f6fb]" />}>
      <WaiterRoute {...props} />
    </Suspense>
  );
}

async function WaiterRoute({ searchParams }: RouteProps) {
  const query = await searchParams;
  await io();
  const raw = Array.isArray(query.slug) ? query.slug[0] : query.slug;
  const slug = (raw?.trim() || "annapurna").toLowerCase();
  if (!getDemoRestaurant(slug)) {
    return (
      <div className="min-h-dvh bg-[#f4f6fb] px-6 py-16 text-center text-[#1f2430]">
        <h1 className="text-2xl font-semibold tracking-tight">Restaurant not found</h1>
        <p className="mt-2 text-sm text-[#8b93a7]">Check the waiter link and try again.</p>
      </div>
    );
  }
  return <WaiterBoard slug={slug} />;
}
