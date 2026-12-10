"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { readCart, readOrder, writeCart, type PlacedOrder } from "@/lib/cart-storage";
import { DietMark } from "@/components/menu/DietMark";
import { formatRupee, type Diet, type MenuItem, type MenuRestaurant } from "@/lib/demo-menu";
import { cartHref, trackHref } from "@/lib/paths";

type DietFilter = "all" | "veg" | "nonveg";

const dietOptions: { id: DietFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "veg", label: "Veg" },
  { id: "nonveg", label: "Non-veg" },
];

export function MenuBoard({ restaurant }: { restaurant: MenuRestaurant }) {
  const [diet, setDiet] = useState<DietFilter>("all");
  const [category, setCategory] = useState("all");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [cartReady, setCartReady] = useState(false);
  const [activeOrder, setActiveOrder] = useState<PlacedOrder | null>(null);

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

  const lines = restaurant.items
    .map((item) => ({ item, count: qty[item.id] ?? 0 }))
    .filter((line) => line.count > 0);
  const itemCount = lines.reduce((sum, line) => sum + line.count, 0);
  const total = lines.reduce((sum, line) => sum + line.count * line.item.price, 0);

  useEffect(() => {
    setQty(readCart(restaurant.slug));
    setCartReady(true);
    setActiveOrder(readOrder(restaurant.slug));
  }, [restaurant.slug]);

  useEffect(() => {
    if (!cartReady) return;
    writeCart(restaurant.slug, qty);
  }, [qty, cartReady, restaurant.slug]);

  function change(id: string, next: number) {
    setQty((current) => {
      const copy = { ...current };
      if (next <= 0) delete copy[id];
      else copy[id] = Math.min(next, 20);
      return copy;
    });
  }

  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto min-h-dvh w-full max-w-md">
        <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white px-4 pb-3 pt-4">
          <div className="flex items-center justify-between text-sm text-neutral-500">
            <p>{restaurant.tableLabel}</p>
            <p className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-green-700" aria-hidden />
              <span
                className={`h-1.5 w-1.5 rounded-full ${restaurant.open ? "bg-green-700" : "bg-neutral-400"}`}
                aria-hidden
              />
              {restaurant.open ? "Open" : "Closed"}
            </p>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{restaurant.name}</h1>
          {!restaurant.open ? (
            <p className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
              Kitchen is closed right now. You can browse the menu, but new orders are paused.
            </p>
          ) : null}
          {activeOrder ? (
            <Link
              href={trackHref(restaurant.slug, restaurant.table)}
              className="mt-3 flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm"
            >
              <span>
                <span className="font-semibold text-neutral-900">Track order {activeOrder.id}</span>
                <span className="mt-0.5 block text-neutral-600">Kitchen status for this table</span>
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
                      restaurantOpen={restaurant.open}
                      count={qty[item.id] ?? 0}
                      priority={index < 2}
                      onAdd={() => change(item.id, (qty[item.id] ?? 0) + 1)}
                      onRemove={() => change(item.id, (qty[item.id] ?? 0) - 1)}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </main>

        {itemCount > 0 && restaurant.open ? (
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur">
            <div className="mx-auto w-full max-w-md">
              <Link
                href={cartHref(restaurant.slug, restaurant.table)}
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
  priority = false,
  onAdd,
  onRemove,
}: {
  item: MenuItem;
  count: number;
  restaurantOpen: boolean;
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
                {item.soldOut ? "Sold out" : "Closed"}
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
