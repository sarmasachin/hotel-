import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PayNow } from "@/components/pay/PayNow";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { cartHref, menuHref, trackHref } from "@/lib/paths";

type RouteProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string | string[] }>;
};

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = getDemoRestaurant(slug);
  return { title: restaurant ? `${restaurant.name} pay` : "Pay" };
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
  const query = await searchParams;
  const tableValue = Array.isArray(query.table) ? query.table[0] : query.table;
  const restaurant = getDemoRestaurant(slug, tableValue);
  if (!restaurant) notFound();
  return (
    <PayNow
      restaurant={restaurant}
      menuPath={menuHref(restaurant.slug, restaurant.table)}
      cartPath={cartHref(restaurant.slug, restaurant.table)}
    />
  );
}
