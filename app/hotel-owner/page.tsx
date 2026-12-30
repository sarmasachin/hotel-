import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { HotelOwnerDashboard } from "@/components/hotel/HotelOwnerDashboard";
import { getDemoHotelMeta } from "@/lib/hotel-store";

type RouteProps = {
  searchParams: Promise<{ slug?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Hotel admin",
  description: "Full hotel admin — stays, room service orders, room QR, and settings.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#7c5cfc",
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f4f6fb]" />}>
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
      <div className="flex min-h-dvh items-center justify-center bg-[#f4f6fb] px-6 py-16 text-center text-[#1f2430]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Hotel not found</h1>
          <p className="mt-2 text-sm text-[#8b93a7]">Check the hotel owner link and try again.</p>
        </div>
      </div>
    );
  }
  return <HotelOwnerDashboard slug={slug} />;
}
