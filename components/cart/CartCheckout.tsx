"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  clearOrder,
  clearShot,
  readCart,
  readOrder,
  writeCart,
  writeOrder,
  type PayChoice,
  type PlacedOrder,
} from "@/lib/cart-storage";
import { OrderDone } from "@/components/cart/OrderDone";
import { PayNow } from "@/components/pay/PayNow";
import { formatRupee, type MenuRestaurant } from "@/lib/demo-menu";
import { cartHref } from "@/lib/paths";

export function CartCheckout({
  restaurant,
  menuPath,
  successPath,
  trackPath,
}: {
  restaurant: MenuRestaurant;
  menuPath: string;
  successPath: string;
  trackPath: string;
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [pay, setPay] = useState<PayChoice | null>(null);
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    const cart = readCart(restaurant.slug);
    setQty(cart);
    setOrder(readOrder(restaurant.slug));
    if (Object.keys(cart).length > 0) setPaying(false);
    setReady(true);
  }, [restaurant.slug]);

  const lines = useMemo(
    () =>
      restaurant.items
        .filter((item) => (qty[item.id] ?? 0) > 0)
        .map((item) => ({ item, count: qty[item.id] })),
    [restaurant.items, qty],
  );
  const total = lines.reduce((sum, line) => sum + line.item.price * line.count, 0);

  function change(id: string, next: number) {
    setQty((current) => {
      const copy = { ...current };
      if (next <= 0) delete copy[id];
      else copy[id] = Math.min(next, 20);
      writeCart(restaurant.slug, copy);
      return copy;
    });
  }

  async function placeOrder() {
    if (placing) return;
    const cleanName = name.trim();
    const cleanPhone = phone.replace(/\s/g, "");
    const cleanEmail = email.trim();
    if (!restaurant.open) {
      setError("Restaurant is closed. New orders are paused.");
      return;
    }
    if (lines.length === 0) {
      setError("Add something from the menu first.");
      return;
    }
    if (cleanName.length < 2) {
      setError("Enter the name for this table.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError("Enter a 10-digit mobile number.");
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email, or leave it blank.");
      return;
    }
    if (!pay) {
      setError("Choose Pay Later or Pay Now.");
      return;
    }
    setPlacing(true);
    setError("");
    const draft: PlacedOrder = {
      id: `AN${Math.floor(1000 + Math.random() * 9000)}`,
      pay,
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      note: note.trim().slice(0, 120),
      claim: false,
      tableLabel: restaurant.tableLabel,
      lines: lines.map((line) => ({
        id: line.item.id,
        name: line.item.name,
        qty: line.count,
        price: line.item.price,
      })),
      total,
      placedAt: Date.now(),
      kitchen: "received",
    };
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: restaurant.slug,
          table: restaurant.table,
          tableLabel: restaurant.tableLabel,
          id: draft.id,
          pay: draft.pay,
          name: draft.name,
          phone: draft.phone,
          email: draft.email,
          note: draft.note,
          lines: draft.lines,
          total: draft.total,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        order?: { id: string; placedAt: number; kitchen?: PlacedOrder["kitchen"] };
      };
      if (!response.ok || !data.ok || !data.order) {
        setError(data.error || "Could not place the order. Try again.");
        setPlacing(false);
        return;
      }
      const placed: PlacedOrder = {
        ...draft,
        id: data.order.id,
        placedAt: data.order.placedAt || draft.placedAt,
        kitchen: data.order.kitchen || "received",
      };
      clearShot(restaurant.slug);
      writeOrder(restaurant.slug, placed);
      writeCart(restaurant.slug, {});
      setQty({});
      setOrder(placed);
      setPlacing(false);
      if (pay === "now") setPaying(true);
    } catch {
      setError("Network error. Try again.");
      setPlacing(false);
    }
  }

  if (!ready) return <div className="min-h-dvh bg-white" />;

  if (paying && order?.pay === "now" && lines.length === 0) {
    return (
      <PayNow
        restaurant={restaurant}
        menuPath={menuPath}
        cartPath={cartHref(restaurant.slug, restaurant.table)}
        trackPath={trackPath}
        onBack={() => setPaying(false)}
      />
    );
  }

  if (lines.length === 0 && order) {
    return (
      <OrderDone
        order={order}
        successPath={successPath}
        trackPath={trackPath}
        onPay={() => setPaying(true)}
        onMore={() => {
          clearOrder(restaurant.slug);
          setOrder(null);
          router.push(menuPath);
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <Link href={menuPath} className="text-sm font-medium text-neutral-600">
          ← Menu
        </Link>
        <p className="mt-4 text-sm text-neutral-500">{restaurant.tableLabel}</p>
        <h1 className="text-2xl font-semibold tracking-tight">Your order</h1>

        {lines.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-neutral-200 px-4 py-8 text-center">
            <p className="font-medium">Your cart is empty</p>
            <Link
              href={menuPath}
              className="mt-4 inline-flex h-11 items-center justify-center rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white"
            >
              Back to menu
            </Link>
          </div>
        ) : (
          <>
            <ul className="mt-4 space-y-3">
              {lines.map((line) => (
                <li key={line.item.id} className="flex items-center gap-3 rounded-2xl border border-neutral-200 p-3">
                  <Image
                    src={line.item.image}
                    alt=""
                    width={64}
                    height={64}
                    className="h-16 w-16 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{line.item.name}</p>
                    <p className="text-sm text-neutral-500">{formatRupee(line.item.price)}</p>
                  </div>
                  <QtyControl
                    count={line.count}
                    onAdd={() => change(line.item.id, line.count + 1)}
                    onRemove={() => change(line.item.id, line.count - 1)}
                  />
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-center justify-between text-base font-semibold">
              <span>Total</span>
              <span>{formatRupee(total)}</span>
            </p>

            <h2 className="mt-8 text-sm font-semibold">For the kitchen</h2>
            <label className="mt-3 block text-sm text-neutral-600">
              Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={40}
                autoComplete="name"
                className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
              />
            </label>
            <label className="mt-3 block text-sm text-neutral-600">
              Mobile
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                inputMode="numeric"
                autoComplete="tel"
                maxLength={10}
                className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
              />
            </label>
            <label className="mt-3 block text-sm text-neutral-600">
              Email (optional)
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                autoComplete="email"
                maxLength={80}
                className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
              />
            </label>
            <label className="mt-3 block text-sm text-neutral-600">
              Note for the kitchen
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={120}
                placeholder="Less spicy, no onion"
                className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
              />
            </label>

            <h2 className="mt-8 text-sm font-semibold">How will you pay?</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <PayButton selected={pay === "later"} onClick={() => setPay("later")} title="Pay Later" detail="Pay at the table" />
              <PayButton selected={pay === "now"} onClick={() => setPay("now")} title="Pay Now" detail="Staff confirms UPI" />
            </div>
            {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
          </>
        )}
      </div>
      {lines.length > 0 ? (
        <div className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-neutral-200 bg-white px-4 py-3">
          <button
            type="button"
            onClick={() => void placeOrder()}
            disabled={placing}
            className="h-12 w-full rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-60"
          >
            {placing ? "Placing…" : `Place order · ${formatRupee(total)}`}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function PayButton({
  selected,
  onClick,
  title,
  detail,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  detail: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-2xl border px-3 py-3 text-left ${
        selected ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white"
      }`}
    >
      <span className="block text-sm font-semibold">{title}</span>
      <span className={`mt-1 block text-xs ${selected ? "text-neutral-200" : "text-neutral-500"}`}>{detail}</span>
    </button>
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
