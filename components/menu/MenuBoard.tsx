"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { orderOnTable } from "@/lib/cart-storage";
import { addCartLine, setCartLineQty, writeCartLines } from "@/lib/cart-lines";
import { useCartLines, usePlacedOrder } from "@/lib/use-guest-session";
import { DietMark } from "@/components/menu/DietMark";
import { GuestTableActions } from "@/components/menu/GuestTableActions";
import { GuestTableMove } from "@/components/menu/GuestTableMove";
import { BackToWebsite } from "@/components/BackToWebsite";
import { MenuModifierSheet } from "@/components/menu/MenuModifierSheet";
import { formatRupee } from "@/lib/format-rupee";
import type { Diet, MenuItem, MenuRestaurant } from "@/lib/demo-menu";
import { cartHref, menuHref, reserveHref, trackHref } from "@/lib/paths";

type DietFilter = "all" | "veg" | "nonveg";

const dietOptions: { id: DietFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "veg", label: "Veg" },
  { id: "nonveg", label: "Non-veg" },
];

export function MenuBoard({
  restaurant,
  allowTableMove = true,
}: {
  restaurant: MenuRestaurant;
  allowTableMove?: boolean;
}) {
  const router = useRouter();
  const [diet, setDiet] = useState<DietFilter>("all");
  const [category, setCategory] = useState("all");
  const lines = useCartLines(restaurant.slug);
  const storedOrder = usePlacedOrder(restaurant.slug);
  const activeOrder = storedOrder && orderOnTable(storedOrder, restaurant) ? storedOrder : null;
  const [picking, setPicking] = useState<MenuItem | null>(null);

  const visible = useMemo(
    () =>
      restaurant.items.filter(
        (item) => matchesDiet(item.diet, diet) && (category === "all" || item.category === category),
      ),
    [restaurant.items, diet, category],
  );

  const groups = restaurant.categories
    .map((name) => ({ name, items: visible.filter((item) => item.category === name) }))
    .filter((group) => group.items.length > 0);

  const itemCount = lines.reduce((sum, line) => sum + line.qty, 0);
  const total = lines.reduce((sum, line) => {
    const item = restaurant.items.find((entry) => entry.id === line.itemId);
    if (!item) return sum;
    const extra = (item.modifiers || []).filter((modifier) => line.modifiers.includes(modifier.id)).reduce((add, modifier) => add + modifier.price, 0);
    return sum + line.qty * (item.price + extra);
  }, 0);
  const kitchenOpen = restaurant.acceptingOrders && restaurant.tableActive;
  const tableOptions = restaurant.tableOptions || [];
  const canPickTable = Boolean(restaurant.isHotelVenue) && !restaurant.table && !restaurant.takeaway && !restaurant.delivery && tableOptions.length > 0;
  const canOrder = kitchenOpen && (Boolean(restaurant.table) || restaurant.takeaway === true || restaurant.delivery === true || canPickTable);
  const needsTableQr = !canPickTable && !restaurant.table && restaurant.takeaway !== true && restaurant.delivery !== true;

  useEffect(() => {
    if (!restaurant.table) return;
    const key = `rqm-scan:${restaurant.slug}:${restaurant.table}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    void fetch("/api/qr-scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: restaurant.slug, table: restaurant.table }),
    }).catch(() => {});
  }, [restaurant.slug, restaurant.table]);

  function countFor(itemId: string) {
    return lines.filter((line) => line.itemId === itemId).reduce((sum, line) => sum + line.qty, 0);
  }

  function addItem(item: MenuItem) {
    if ((item.modifiers || []).length > 0) {
      setPicking(item);
      return;
    }
    writeCartLines(restaurant.slug, addCartLine(lines, item.id, []));
  }

  function removeItem(itemId: string) {
    const line = [...lines].reverse().find((entry) => entry.itemId === itemId);
    if (!line) return;
    writeCartLines(restaurant.slug, setCartLineQty(lines, line.key, line.qty - 1));
  }

  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto min-h-dvh w-full max-w-md">
        <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white px-4 pb-3 pt-4">
          <BackToWebsite className="mb-2 inline-block text-sm font-medium text-neutral-700" />
          <div className="flex items-center justify-between text-sm text-neutral-500">
            <p>{restaurant.tableLabel}</p>
            <p className="inline-flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${kitchenOpen ? "bg-green-700" : "bg-neutral-400"}`}
                aria-hidden
              />
              {kitchenOpen ? "Open" : "Closed"}
            </p>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{restaurant.name}</h1>
          {!restaurant.tableActive ? (
            <p className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
              This table QR is not active. Ask staff for a working table code.
            </p>
          ) : !restaurant.acceptingOrders ? (
            <p className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
              Kitchen is closed right now. You can browse the menu, but new orders are paused.
            </p>
          ) : canPickTable ? (
            <div className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 py-3">
              <label className="block text-xs font-semibold text-neutral-700" htmlFor="menu-table-picker">
                Select your table to order dine-in
              </label>
              <select
                id="menu-table-picker"
                defaultValue=""
                onChange={(event) => {
                  const id = event.target.value;
                  if (!id) return;
                  router.push(menuHref(restaurant.slug, id));
                }}
                className="mt-1.5 h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-900 outline-none focus:border-neutral-900"
              >
                <option value="">Choose dining table…</option>
                {tableOptions.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-neutral-500">
                You can add items now and pick your table before placing the order.
              </p>
            </div>
          ) : needsTableQr ? (
            <p className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
              Scan the table QR on your table to place a dine-in order. Takeaway, delivery, and reservations stay open.
            </p>
          ) : null}
          <GuestTableActions slug={restaurant.slug} table={restaurant.tableActive ? restaurant.table : null} />
          {allowTableMove ? (
            <GuestTableMove slug={restaurant.slug} table={restaurant.tableActive ? restaurant.table : null} tableLabel={restaurant.tableLabel} />
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <Link href={menuHref(restaurant.slug, null, true)} className="rounded-full border border-neutral-300 px-3 py-1.5 font-semibold">
              Takeaway / parcel
            </Link>
            <Link href={menuHref(restaurant.slug, null, false, true)} className="rounded-full border border-neutral-300 px-3 py-1.5 font-semibold">
              Home delivery
            </Link>
            <Link href={reserveHref(restaurant.slug)} className="rounded-full border border-neutral-300 px-3 py-1.5 font-semibold">
              Reserve table
            </Link>
          </div>
          {activeOrder ? (
            <Link
              href={trackHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
              className="mt-3 flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm"
            >
              <span>
                <span className="font-semibold text-neutral-900">Track order {activeOrder.id}</span>
                <span className="mt-0.5 block text-neutral-600">
                  {restaurant.delivery
                    ? "Kitchen status for this delivery order"
                    : restaurant.takeaway
                      ? "Kitchen status for this takeaway order"
                      : "Kitchen status for this table"}
                </span>
              </span>
              <span className="font-semibold text-neutral-900" aria-hidden>
                →
              </span>
            </Link>
          ) : null}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {dietOptions.map((option) => {
              const selected = diet === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDiet(option.id)}
                  className={`h-11 rounded-full text-sm font-semibold ${
                    selected ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white text-neutral-900"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex gap-3 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1">
              <DietMark diet="veg" /> Veg
            </span>
            <span className="inline-flex items-center gap-1">
              <DietMark diet="nonveg" /> Non-veg
            </span>
            <span className="inline-flex items-center gap-1">
              <DietMark diet="egg" /> Egg
            </span>
          </div>
          <div className="mt-3 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {["all", ...restaurant.categories].map((name) => {
              const selected = category === name;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCategory(name)}
                  className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium ${
                    selected ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white text-neutral-800"
                  }`}
                >
                  {name === "all" ? "All" : name}
                </button>
              );
            })}
          </div>
        </header>

        <main className={`space-y-6 px-4 py-4 ${itemCount > 0 ? "pb-28" : "pb-8"}`}>
          {groups.length === 0 ? (
            <p className="rounded-2xl border border-neutral-200 px-4 py-8 text-center text-sm text-neutral-600">
              Nothing in this filter. Tap All to see the full menu.
            </p>
          ) : (
            groups.map((group) => (
              <section key={group.name}>
                <h2 className="text-sm font-semibold text-neutral-900">{group.name}</h2>
                <div className="mt-2 space-y-3">
                  {group.items.map((item, index) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      restaurantOpen={canOrder}
                      needsTableQr={needsTableQr}
                      count={countFor(item.id)}
                      priority={index < 2}
                      onAdd={() => addItem(item)}
                      onRemove={() => removeItem(item.id)}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </main>

        {picking ? (
          <MenuModifierSheet
            item={picking}
            onClose={() => setPicking(null)}
            onAdd={(modifiers) => {
              writeCartLines(restaurant.slug, addCartLine(lines, picking.id, modifiers));
              setPicking(null);
            }}
          />
        ) : null}

        {itemCount > 0 && canOrder ? (
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur">
            <div className="mx-auto w-full max-w-md">
              <Link
                href={cartHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
                className="flex h-12 w-full items-center justify-between rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white"
              >
                <span>
                  {itemCount} {itemCount === 1 ? "item" : "items"} · View order
                </span>
                <span>{formatRupee(total)}</span>
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function matchesDiet(diet: Diet, filter: DietFilter) {
  if (filter === "all") return true;
  if (filter === "veg") return diet === "veg";
  return diet === "nonveg" || diet === "egg";
}

function ItemCard({
  item,
  count,
  restaurantOpen,
  needsTableQr,
  priority = false,
  onAdd,
  onRemove,
}: {
  item: MenuItem;
  count: number;
  restaurantOpen: boolean;
  needsTableQr: boolean;
  priority?: boolean;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const blocked = item.soldOut || !restaurantOpen;
  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-3">
      <div className="flex gap-3">
        <Image
          src={item.image}
          unoptimized={item.image.startsWith("/api/")}
          alt={item.name}
          width={112}
          height={112}
          className="h-28 w-28 shrink-0 rounded-xl object-cover"
          priority={priority}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <span className="mt-0.5">
              <DietMark diet={item.diet} />
            </span>
            <h3 className="font-semibold leading-5">{item.name}</h3>
          </div>
          {item.detail ? <p className="mt-1 text-sm leading-5 text-neutral-500">{item.detail}</p> : null}
          {item.note ? <p className="mt-1 text-xs font-medium text-neutral-700">{item.note}</p> : null}
          {item.diet === "egg" ? <p className="mt-1 text-xs font-medium text-neutral-700">Contains egg</p> : null}
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="font-semibold">{formatRupee(item.price)}</p>
            {blocked ? (
              <span className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold text-neutral-500">
                {item.soldOut ? "Sold out" : needsTableQr ? "Scan QR" : "Closed"}
              </span>
            ) : count === 0 ? (
              <button
                type="button"
                onClick={onAdd}
                className="h-10 rounded-full border border-neutral-900 px-5 text-sm font-semibold"
              >
                Add
              </button>
            ) : (
              <QtyControl count={count} onAdd={onAdd} onRemove={onRemove} />
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function QtyControl({ count, onAdd, onRemove }: { count: number; onAdd: () => void; onRemove: () => void }) {
  return (
    <div className="inline-flex h-10 items-center rounded-full border border-neutral-900">
      <button type="button" onClick={onRemove} className="h-10 w-10 text-lg leading-none" aria-label="Remove one">
        −
      </button>
      <span className="min-w-5 text-center text-sm font-semibold">{count}</span>
      <button type="button" onClick={onAdd} className="h-10 w-10 text-lg leading-none" aria-label="Add one">
        +
      </button>
    </div>
  );
}
