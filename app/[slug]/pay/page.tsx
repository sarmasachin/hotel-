import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuestModeRemember } from "@/components/menu/GuestModeRemember";
import { PayNow } from "@/components/pay/PayNow";
import { getDemoRestaurantName } from "@/lib/demo-menu";
import { getLiveRestaurant } from "@/lib/live-restaurant";
import { cartHref, menuHref, trackHref } from "@/lib/paths";
import { readGuestModeOrSaved } from "@/lib/guest-mode-server";

type RouteProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string | string[]; takeaway?: string | string[]; delivery?: string | string[] }>;
};

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const name = getDemoRestaurantName(slug);
  return { title: name ? `${name} pay` : "Pay" };
}

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-white" />}>
      <PayRoute {...props} />
    </Suspense>
  );
}

async function PayRoute({ params, searchParams }: RouteProps) {
  const { slug } = await params;
  const mode = await readGuestModeOrSaved(slug, await searchParams);
  const restaurant = await getLiveRestaurant(slug, mode.table, mode.takeaway, mode.delivery);
  if (!restaurant) notFound();
  return (
    <>
      <GuestModeRemember
        slug={restaurant.slug}
        table={restaurant.table}
        takeaway={restaurant.takeaway}
        delivery={restaurant.delivery}
      />
      <PayNow
        restaurant={restaurant}
        menuPath={menuHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
        cartPath={cartHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
        trackPath={trackHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
      />
    </>
  );
}
