import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderTrack } from "@/components/cart/OrderTrack";
import { MenuFallback } from "@/components/menu/MenuFallback";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { menuHref, payHref, successHref } from "@/lib/paths";

type RouteProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string | string[] }>;
};

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = getDemoRestaurant(slug);
  return { title: restaurant ? `${restaurant.name} track order` : "Track order" };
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
  const query = await searchParams;
  const tableValue = Array.isArray(query.table) ? query.table[0] : query.table;
  const restaurant = getDemoRestaurant(slug, tableValue);
  if (!restaurant) notFound();
  return (
    <OrderTrack
      restaurant={restaurant}
      menuPath={menuHref(restaurant.slug, restaurant.table)}
      payPath={payHref(restaurant.slug, restaurant.table)}
      successPath={successHref(restaurant.slug, restaurant.table)}
    />
  );
}
