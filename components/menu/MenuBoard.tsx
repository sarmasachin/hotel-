"use client";

import { useEffect, useMemo, useState } from "react";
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
import { MenuBoardItemCard } from "@/components/menu/MenuBoardItemCard";
import { formatRupee } from "@/lib/format-rupee";
import type { Diet, MenuItem, MenuRestaurant } from "@/lib/demo-menu";
import { cartHref, menuHref, reserveHref, trackHref } from "@/lib/paths";
import "@/app/[slug]/cafe-menu.css";

type DietFilter = "all" | "veg" | "nonveg";

function matchesDiet(diet: Diet, filter: DietFilter) {
  if (filter === "all") return true;
  if (filter === "veg") return diet === "veg";
  return diet === "nonveg" || diet === "egg";
}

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
  const [query, setQuery] = useState("");
  const lines = useCartLines(restaurant.slug);
  const storedOrder = usePlacedOrder(restaurant.slug);
  const activeOrder = storedOrder && orderOnTable(storedOrder, restaurant) ? storedOrder : null;
  const [picking, setPicking] = useState<MenuItem | null>(null);

  const dietAndQueryFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return restaurant.items.filter((item) => {
      if (!matchesDiet(item.diet, diet)) return false;
      if (!q) return true;
      return [item.name, item.category, item.detail || ""].join(" ").toLowerCase().includes(q);
    });
  }, [restaurant.items, diet, query]);

  const visible = useMemo(
    () => dietAndQueryFiltered.filter((item) => category === "all" || item.category === category),
    [dietAndQueryFiltered, category],
  );

  const groups = restaurant.categories
    .map((name) => ({ name, items: visible.filter((item) => item.category === name) }))
    .filter((group) => group.items.length > 0);

  const itemCount = lines.reduce((sum, line) => sum + line.qty, 0);
  const total = lines.reduce((sum, line) => {
    const item = restaurant.items.find((entry) => entry.id === line.itemId);
    if (!item) return sum;
    const extra = (item.modifiers || [])
      .filter((modifier) => line.modifiers.includes(modifier.id))
      .reduce((add, modifier) => add + modifier.price, 0);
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
    <div className="cafe-menu-root">
      <div className="mx-auto min-h-dvh w-full max-w-lg">
        {/* Boutique Warm-Cream Cafe Hero */}
        <header className="cafe-hero">
          <div className="flex items-center justify-between gap-2">
            <BackToWebsite className="cafe-back-pill" />
            <span className={`cafe-status-pill ${kitchenOpen ? "" : "is-closed"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${kitchenOpen ? "bg-[#1d5c3f]" : "bg-[#8a7a68]"}`} aria-hidden />
              {kitchenOpen ? "Open now" : "Closed"}
            </span>
          </div>

          <div className="mt-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9b6a36]">
              {restaurant.tableLabel} · Freshly crafted
            </p>
            <h1 className="cafe-brand-title mt-1">{restaurant.name}</h1>
          </div>

          <nav className="cafe-mode-track" aria-label="Order mode">
            <Link
              href={menuHref(restaurant.slug, null, true)}
              className={`cafe-mode-btn ${restaurant.takeaway ? "is-active" : ""}`}
            >
              Takeaway
            </Link>
            <Link
              href={menuHref(restaurant.slug, null, false, true)}
              className={`cafe-mode-btn ${restaurant.delivery ? "is-active" : ""}`}
            >
              Delivery
            </Link>
            <Link href={reserveHref(restaurant.slug)} className="cafe-mode-btn">
              Reserve table
            </Link>
          </nav>

          {!restaurant.tableActive ? (
            <p className="mt-3 rounded-2xl border border-[#e3d2bc] bg-[#fffaf2] px-3.5 py-2.5 text-xs font-medium text-[#6e5030]">
              This table QR is not active. Ask staff for a working table code.
            </p>
          ) : !restaurant.acceptingOrders ? (
            <p className="mt-3 rounded-2xl border border-[#e3d2bc] bg-[#fffaf2] px-3.5 py-2.5 text-xs font-medium text-[#6e5030]">
              Kitchen is closed right now. You can browse freely, orders resume shortly.
            </p>
          ) : canPickTable ? (
            <div className="mt-3 rounded-2xl border border-[#e3d2bc] bg-[#fffdf9] p-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6e5030]" htmlFor="menu-table-picker">
                Select dining table
              </label>
              <select
                id="menu-table-picker"
                defaultValue=""
                onChange={(event) => {
                  const id = event.target.value;
                  if (!id) return;
                  router.push(menuHref(restaurant.slug, id));
                }}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#dfd2bf] bg-white px-3 text-sm font-semibold text-[#1f1712] outline-none focus:border-[#b07335]"
              >
                <option value="">Choose your table…</option>
                {tableOptions.map((table) => (
                  <option key={table.id} value={table.id}>{table.label}</option>
                ))}
              </select>
            </div>
          ) : needsTableQr ? (
            <p className="mt-3 rounded-2xl border border-[#e3d2bc] bg-[#fffaf2] px-3.5 py-2.5 text-xs font-medium text-[#6e5030]">
              Scan your table QR to order dine-in. Takeaway, delivery, and reservations are open.
            </p>
          ) : null}

          <div className="mt-2">
            <GuestTableActions slug={restaurant.slug} table={restaurant.tableActive ? restaurant.table : null} />
            {allowTableMove ? (
              <GuestTableMove slug={restaurant.slug} table={restaurant.tableActive ? restaurant.table : null} tableLabel={restaurant.tableLabel} />
            ) : null}
          </div>

          {activeOrder ? (
            <Link
              href={trackHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
              className="mt-3 flex items-center justify-between rounded-2xl border border-[#d6c2a5] bg-[#1f1712] px-4 py-3 text-xs text-[#fbf5ea]"
            >
              <span>
                <span className="font-bold">Track order {activeOrder.id}</span>
                <span className="mt-0.5 block text-[#d9cbb7]">
                  {restaurant.delivery ? "Live delivery status" : restaurant.takeaway ? "Live takeaway status" : "Live kitchen status"}
                </span>
              </span>
              <span className="text-base font-bold text-[#d4b37e]" aria-hidden>→</span>
            </Link>
          ) : null}
        </header>

        {/* Compact Sticky Search + Diet + Category Bar */}
        <div className="cafe-sticky-bar space-y-2.5">
          <div className="flex items-center gap-2">
            <label className="relative min-w-0 flex-1">
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c8a76]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search chai, paneer, breakfast…"
                aria-label="Search menu items"
                className="cafe-search"
              />
            </label>
          </div>

          <div className="cafe-diet-track" role="group" aria-label="Dietary filter">
            <button type="button" aria-pressed={diet === "all"} onClick={() => setDiet("all")} className={`cafe-diet-btn ${diet === "all" ? "is-active" : ""}`}>
              All
            </button>
            <button type="button" aria-pressed={diet === "veg"} onClick={() => setDiet("veg")} className={`cafe-diet-btn ${diet === "veg" ? "is-active" : ""}`}>
              <DietMark diet="veg" /> Veg
            </button>
            <button type="button" aria-pressed={diet === "nonveg"} onClick={() => setDiet("nonveg")} className={`cafe-diet-btn ${diet === "nonveg" ? "is-active" : ""}`}>
              <DietMark diet="nonveg" /> Non-veg
            </button>
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")} className={`cafe-cat-chip ${category === "all" ? "is-active" : ""}`}>
              All <span className="cafe-cat-count">{dietAndQueryFiltered.length}</span>
            </button>
            {restaurant.categories.map((name) => {
              const cnt = dietAndQueryFiltered.filter((i) => i.category === name).length;
              if (cnt === 0 && category !== name) return null;
              return (
                <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(name)} className={`cafe-cat-chip ${category === name ? "is-active" : ""}`}>
                  {name} <span className="cafe-cat-count">{cnt}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Gourmet Dish Sections */}
        <main className="space-y-6 px-4 pb-28 pt-5">
          {groups.length === 0 ? (
            <div className="rounded-3xl border border-[#e7dccb] bg-[#fffdf9] px-5 py-10 text-center">
              <p className="font-serif text-base font-bold text-[#1f1712]">No dishes found</p>
              <p className="mt-1 text-xs text-[#7c6a57]">Try a different search, dietary filter, or category.</p>
              <button
                type="button"
                onClick={() => { setQuery(""); setDiet("all"); setCategory("all"); }}
                className="mt-4 rounded-full bg-[#1f1712] px-4 py-2 text-xs font-bold text-[#fbf7f0]"
              >
                Show full menu
              </button>
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.name}>
                <div className="cafe-section-head">
                  <h2 className="cafe-section-title">{group.name}</h2>
                  <span className="cafe-section-rule" aria-hidden />
                  <span className="text-[11px] font-bold text-[#8a755e]">
                    {group.items.length} item{group.items.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="space-y-3">
                  {group.items.map((item, index) => (
                    <MenuBoardItemCard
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
          <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#f8f3eb] via-[#f8f3eb]/90 to-transparent px-4 pb-4 pt-3">
            <div className="mx-auto w-full max-w-lg">
              <Link
                href={cartHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
                className="cafe-cart-pill"
              >
                <span>
                  {itemCount} {itemCount === 1 ? "item" : "items"} · View order →
                </span>
                <span className="text-[#f0d7a7] tabular-nums">{formatRupee(total)}</span>
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
