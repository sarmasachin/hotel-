import { Suspense } from "react";
import type { Metadata } from "next";
import { GuestBillPage } from "@/components/hotel/GuestBillPage";
import { getDemoHotelMeta } from "@/lib/hotel-store";

type RouteProps = {
  searchParams: Promise<{ slug?: string | string[]; token?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Guest bill",
  description: "Guest details, send bill by email, and download stay bill.",
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="hotel-front-desk min-h-dvh" />}>
      <BillRoute {...props} />
    </Suspense>
  );
}

async function BillRoute({ searchParams }: RouteProps) {
  const query = await searchParams;
  const rawSlug = Array.isArray(query.slug) ? query.slug[0] : query.slug;
  const rawToken = Array.isArray(query.token) ? query.token[0] : query.token;
  const slug = (rawSlug?.trim() || "himalayan-roost").toLowerCase();
  const token = rawToken?.trim() || "";

  if (!getDemoHotelMeta(slug)) {
    return (
      <div className="hotel-front-desk fd-gate">
        <div className="fd-gate-card">
          <h1>Hotel not found</h1>
          <p>Check the bill link and try again.</p>
        </div>
      </div>
    );
  }
  if (!token) {
    return (
      <div className="hotel-front-desk fd-gate">
        <div className="fd-gate-card">
          <h1>Room required</h1>
          <p>Open this page from a room on the front desk.</p>
        </div>
      </div>
    );
  }

  return <GuestBillPage slug={slug} token={token} />;
}
