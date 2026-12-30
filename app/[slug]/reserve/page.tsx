import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuestReserveForm } from "@/components/menu/GuestReserveForm";
import { MenuFallback } from "@/components/menu/MenuFallback";
import { getDemoRestaurantName } from "@/lib/demo-menu";
import { getLiveRestaurant } from "@/lib/live-restaurant";
import { menuHref } from "@/lib/paths";

type RouteProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const name = getDemoRestaurantName(slug);
  return { title: name ? `${name} reserve` : "Reserve" };
}

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<MenuFallback />}>
      <ReserveRoute {...props} />
    </Suspense>
  );
}

async function ReserveRoute({ params }: RouteProps) {
  const { slug } = await params;
  const restaurant = await getLiveRestaurant(slug);
  if (!restaurant) notFound();
  return <GuestReserveForm slug={restaurant.slug} restaurantName={restaurant.name} menuPath={menuHref(restaurant.slug, null)} />;
}
