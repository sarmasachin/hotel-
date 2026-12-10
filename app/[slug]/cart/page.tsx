import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CartCheckout } from "@/components/cart/CartCheckout";
import { MenuFallback } from "@/components/menu/MenuFallback";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { menuHref, successHref, trackHref } from "@/lib/paths";

type RouteProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string | string[] }>;
};

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = getDemoRestaurant(slug);
  return { title: restaurant ? `${restaurant.name} cart` : "Cart" };
}

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<MenuFallback />}>
      <CartRoute {...props} />
    </Suspense>
  );
}

async function CartRoute({ params, searchParams }: RouteProps) {
  const { slug } = await params;
  const query = await searchParams;
  const tableValue = Array.isArray(query.table) ? query.table[0] : query.table;
  const restaurant = getDemoRestaurant(slug, tableValue);
  if (!restaurant) notFound();
  return (
    <CartCheckout
      restaurant={restaurant}
      menuPath={menuHref(restaurant.slug, restaurant.table)}
      successPath={successHref(restaurant.slug, restaurant.table)}
      trackPath={trackHref(restaurant.slug, restaurant.table)}
    />
  );
}
