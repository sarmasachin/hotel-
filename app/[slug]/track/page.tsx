import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderTrack } from "@/components/cart/OrderTrack";
import { GuestModeRemember } from "@/components/menu/GuestModeRemember";
import { MenuFallback } from "@/components/menu/MenuFallback";
import { getDemoRestaurantName } from "@/lib/demo-menu";
import { getLiveRestaurant } from "@/lib/live-restaurant";
import { menuHref, payHref, successHref } from "@/lib/paths";
import { readGuestModeOrSaved } from "@/lib/guest-mode-server";

type RouteProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string | string[]; takeaway?: string | string[]; delivery?: string | string[] }>;
};

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const name = getDemoRestaurantName(slug);
  return { title: name ? `${name} track order` : "Track order" };
}

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<MenuFallback />}>
      <TrackRoute {...props} />
    </Suspense>
  );
}

async function TrackRoute({ params, searchParams }: RouteProps) {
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
      <OrderTrack
        restaurant={restaurant}
        menuPath={menuHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
        payPath={payHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
        successPath={successHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
      />
    </>
  );
}
