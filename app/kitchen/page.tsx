import { Suspense } from "react";
import type { Metadata } from "next";
import { KitchenBoard } from "@/components/kitchen/KitchenBoard";
import { getDemoRestaurant } from "@/lib/demo-menu";

type RouteProps = {
  searchParams: Promise<{ slug?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Kitchen board",
  description: "Live kitchen order board for restaurant staff.",
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-white" />}>
      <KitchenRoute {...props} />
    </Suspense>
  );
}

async function KitchenRoute({ searchParams }: RouteProps) {
  const query = await searchParams;
  const raw = Array.isArray(query.slug) ? query.slug[0] : query.slug;
  const slug = (raw?.trim() || "annapurna").toLowerCase();
  if (!getDemoRestaurant(slug)) {
    return (
      <div className="min-h-dvh bg-white px-6 py-16 text-center text-neutral-900">
        <h1 className="text-2xl font-semibold tracking-tight">Restaurant not found</h1>
        <p className="mt-2 text-sm text-neutral-600">Check the kitchen link and try again.</p>
      </div>
    );
  }
  return <KitchenBoard slug={slug} />;
}
