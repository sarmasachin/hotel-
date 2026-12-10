import { Suspense } from "react";
import type { Metadata } from "next";
import { GuestBillPage } from "@/components/hotel/GuestBillPage";
import { getDemoHotelMeta } from "@/lib/demo-hotel";

type RouteProps = {
  searchParams: Promise<{ slug?: string | string[]; token?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Guest bill",
  description: "Guest details, send bill by email, and download stay bill.",
};

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="hotel-admin min-h-dvh" />}>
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
      <div className="hotel-admin flex min-h-dvh items-center justify-center px-6 py-16 text-center">
        <div>
          <h1 className="ha-display text-3xl tracking-tight">Hotel not found</h1>
          <p className="mt-2 text-sm text-[color:var(--ha-muted)]">Check the bill link and try again.</p>
        </div>
      </div>
    );
  }
  if (!token) {
    return (
      <div className="hotel-admin flex min-h-dvh items-center justify-center px-6 py-16 text-center">
        <div>
          <h1 className="ha-display text-3xl tracking-tight">Room required</h1>
          <p className="mt-2 text-sm text-[color:var(--ha-muted)]">
            Open this page from a room on the front desk.
          </p>
        </div>
      </div>
    );
  }

  return <GuestBillPage slug={slug} token={token} />;
}
