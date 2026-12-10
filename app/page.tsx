import { Suspense } from "react";
import { MenuBoard } from "@/components/menu/MenuBoard";
import { MenuFallback } from "@/components/menu/MenuFallback";
import { getDemoRestaurant } from "@/lib/demo-menu";

export default function Home() {
  const restaurant = getDemoRestaurant("annapurna", "12");
  if (!restaurant) return null;
  return (
    <Suspense fallback={<MenuFallback />}>
      <MenuBoard restaurant={restaurant} />
    </Suspense>
  );
}
