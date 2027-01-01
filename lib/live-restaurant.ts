import { io } from "next/cache";
import { getDemoRestaurant } from "@/lib/demo-menu";
import { applyStockSoldOut } from "@/lib/restaurant-inventory";

export async function getLiveRestaurant(slug: string, table?: string, takeaway = false, delivery = false) {
  await io();
  const offPremise = takeaway || delivery;
  const restaurant = getDemoRestaurant(slug, offPremise ? undefined : table, new Date());
  if (!restaurant) return null;
  const items = applyStockSoldOut(slug, restaurant.items);
  if (delivery) {
    return {
      ...restaurant,
      items,
      table: null,
      tableLabel: "Delivery",
      tableActive: true,
      takeaway: false,
      delivery: true,
    };
  }
  if (takeaway && !restaurant.table) {
    return { ...restaurant, items, table: null, tableLabel: "Takeaway", tableActive: true, takeaway: true, delivery: false };
  }
  if (!restaurant.table) {
    return {
      ...restaurant,
      items,
      tableLabel: restaurant.isHotelVenue ? "Choose table" : "Scan table QR",
      takeaway: false,
      delivery: false,
    };
  }
  return { ...restaurant, items, takeaway: false, delivery: false };
}
