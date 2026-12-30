import { getDemoRestaurant } from "@/lib/demo-menu";
import { findOwnerTable } from "@/lib/owner-tables";
import { createBillId, priceOrder } from "@/lib/restaurant-bill";
import { openBillIdForTable } from "@/lib/restaurant-bill-ops";
import { previewOffer } from "@/lib/restaurant-offers";
import { previewRedeem, redeemLoyalty } from "@/lib/restaurant-loyalty";
import { applyStockSoldOut, assertStock, takeStock } from "@/lib/restaurant-inventory";
import { createOrderId, type KitchenTicket } from "@/lib/kitchen-orders";

type RawLine = { id?: string; qty?: number; modifiers?: string[] };

export function placeRestaurantOrder(input: {
  slug: string;
  table?: string | null;
  takeaway?: boolean;
  delivery?: boolean;
  address?: string;
  pay?: "later" | "now";
  name?: string;
  phone?: string;
  email?: string;
  note?: string;
  lines?: RawLine[];
  id?: string;
  couponCode?: string;
  redeemPoints?: number;
  staffOrder?: boolean;
}) {
  const slug = input.slug.trim();
  const delivery = input.delivery === true;
  const takeaway = !delivery && input.takeaway === true;
  const offPremise = takeaway || delivery;
  const table = offPremise ? undefined : input.table?.trim() || undefined;
  const restaurant = getDemoRestaurant(slug, table, new Date());
  if (!restaurant) return { ok: false as const, error: "Restaurant not found.", status: 404 };
  if (!offPremise && !table) {
    return { ok: false as const, error: "Scan the table QR to place a dine-in order.", status: 400 };
  }
  if (!offPremise && restaurant.table && !findOwnerTable(slug, restaurant.table)) {
    return { ok: false as const, error: "This table QR is not active.", status: 400 };
  }
  if (!restaurant.acceptingOrders) {
    return { ok: false as const, error: "Restaurant is closed. New orders are paused.", status: 403 };
  }

  const staffOrder = input.staffOrder === true;
  let name = input.name?.trim() || "";
  const phone = (input.phone || "").replace(/\s/g, "");
  const email = input.email?.trim() || "";
  const note = (input.note || "").trim().slice(0, 120);
  const address = (input.address || "").replace(/\s+/g, " ").trim().slice(0, 180);
  const pay = input.pay === "now" ? "now" : input.pay === "later" ? "later" : null;
  const rawLines = Array.isArray(input.lines)
    ? input.lines
        .map((line) => ({
          id: String(line.id || "").trim(),
          qty: Number(line.qty),
          modifiers: Array.isArray(line.modifiers) ? line.modifiers.map((id) => String(id)) : [],
        }))
        .filter((line) => line.id && Number.isInteger(line.qty) && line.qty > 0 && line.qty <= 20)
    : [];

  if (staffOrder && name.length < 2) name = restaurant.tableLabel;
  if (name.length < 2) {
    return { ok: false as const, error: offPremise ? "Enter the name for this order." : "Enter the name for this table.", status: 400 };
  }
  if (staffOrder) {
    if (phone && !/^[6-9]\d{9}$/.test(phone)) {
      return { ok: false as const, error: "Enter a 10-digit mobile number, or leave it blank.", status: 400 };
    }
  } else if (!/^[6-9]\d{9}$/.test(phone)) {
    return { ok: false as const, error: "Enter a 10-digit mobile number.", status: 400 };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false as const, error: "Enter a valid email, or leave it blank.", status: 400 };
  }
  if (delivery && address.length < 8) {
    return { ok: false as const, error: "Enter the full delivery address.", status: 400 };
  }
  if (!pay) return { ok: false as const, error: "Choose Pay Later or Pay Now.", status: 400 };
  if (rawLines.length === 0) return { ok: false as const, error: "Add something from the menu first.", status: 400 };

  const menuById = new Map(applyStockSoldOut(slug, restaurant.items).map((item) => [item.id, item]));
  const lines: KitchenTicket["lines"] = [];
  const need = new Map<string, number>();
  for (const line of rawLines) {
    const menuItem = menuById.get(line.id);
    if (!menuItem) return { ok: false as const, error: "Menu item not found.", status: 400 };
    if (menuItem.soldOut) return { ok: false as const, error: `${menuItem.name} is sold out.`, status: 400 };
    const available = menuItem.modifiers || [];
    const chosen: { id: string; name: string; price: number }[] = [];
    for (const modifierId of line.modifiers) {
      const modifier = available.find((entry) => entry.id === modifierId);
      if (!modifier) return { ok: false as const, error: `Choose a valid add-on for ${menuItem.name}.`, status: 400 };
      if (!chosen.some((entry) => entry.id === modifier.id)) chosen.push(modifier);
    }
    const extra = chosen.reduce((sum, modifier) => sum + modifier.price, 0);
    const label = chosen.length > 0 ? `${menuItem.name} (${chosen.map((modifier) => modifier.name).join(", ")})` : menuItem.name;
    lines.push({
      id: chosen.length > 0 ? `${menuItem.id}:${chosen.map((modifier) => modifier.id).join(",")}` : menuItem.id,
      name: label,
      qty: line.qty,
      price: menuItem.price + extra,
      modifiers: chosen,
    });
    need.set(menuItem.id, (need.get(menuItem.id) || 0) + line.qty);
  }

  const stock = assertStock(slug, need);
  if (!stock.ok) return { ok: false as const, error: stock.error, status: 400 };

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  let couponDiscount = 0;
  let couponCode = "";
  if (input.couponCode?.trim()) {
    const offer = previewOffer(slug, input.couponCode, subtotal);
    if (!offer.ok) return { ok: false as const, error: offer.error, status: 400 };
    couponDiscount = offer.discount;
    couponCode = offer.offer.code;
  }

  const redeem = previewRedeem(slug, phone, Number(input.redeemPoints) || 0, Math.max(0, subtotal - couponDiscount));
  if (!redeem.ok) return { ok: false as const, error: redeem.error, status: 400 };

  const priced = priceOrder(lines, restaurant.gstPercent, couponDiscount + redeem.discount);
  const orderId = input.id?.trim() || createOrderId(slug);
  const taken = takeStock(slug, need, orderId);
  if (!taken.ok) return { ok: false as const, error: taken.error, status: 400 };
  if (redeem.points > 0) {
    const spent = redeemLoyalty(slug, phone, name, redeem.points);
    if (!spent.ok) return { ok: false as const, error: spent.error, status: 400 };
  }

  const now = Date.now();
  const ticket: KitchenTicket = {
    id: orderId,
    slug,
    table: offPremise ? null : restaurant.table,
    tableLabel: delivery ? "Delivery" : takeaway ? "Takeaway" : restaurant.table ? restaurant.tableLabel : "Your table",
    channel: delivery ? "delivery" : takeaway ? "takeaway" : "dinein",
    address: delivery ? address : undefined,
    pay,
    claim: false,
    paid: false,
    paidAt: null,
    paidBy: null,
    name,
    phone,
    email,
    note,
    lines,
    total: priced.total,
    placedAt: now,
    kitchen: "received",
    updatedAt: now,
    billId: !offPremise && restaurant.table ? openBillIdForTable(slug, restaurant.table) || createBillId() : createBillId(),
    subtotal: priced.subtotal,
    taxPercent: priced.taxPercent,
    taxAmount: priced.taxAmount,
    discount: priced.discount,
    refunded: false,
    couponCode: couponCode || undefined,
    loyaltyRedeemed: redeem.points,
    stockLines: [...need.entries()].map(([id, qty]) => ({ id, qty })),
  };
  return { ok: true as const, ticket };
}
