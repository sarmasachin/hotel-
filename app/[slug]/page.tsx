import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MenuBoard } from "@/components/menu/MenuBoard";
import { MenuFallback } from "@/components/menu/MenuFallback";
import { getDemoRestaurantName } from "@/lib/demo-menu";
import { getLiveRestaurant } from "@/lib/live-restaurant";
import { GuestModeRemember } from "@/components/menu/GuestModeRemember";
import { readGuestModeOrSaved } from "@/lib/guest-mode-server";

type RouteProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string | string[]; takeaway?: string | string[]; delivery?: string | string[] }>;
};

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const name = getDemoRestaurantName(slug);
  return { title: name ? `${name} menu` : "Menu" };
}

export default function Page(props: RouteProps) {
  return (
    <Suspense fallback={<MenuFallback />}>
      <MenuRoute {...props} />
    </Suspense>
  );
}

async function MenuRoute({ params, searchParams }: RouteProps) {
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
      <MenuBoard restaurant={restaurant} allowTableMove={Boolean(mode.table) && !mode.takeaway && !mode.delivery} />
    </>
  );
}
