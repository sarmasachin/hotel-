"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearOrder, clearShot, orderOnTable, writeOrder, type PayChoice, type PlacedOrder } from "@/lib/cart-storage";
import { useCartLines, useHydrated, usePlacedOrder } from "@/lib/use-guest-session";
import { OrderDone } from "@/components/cart/OrderDone";
import { PayNow } from "@/components/pay/PayNow";
import { formatRupee } from "@/lib/format-rupee";
import type { MenuRestaurant } from "@/lib/demo-menu";
import { cartHref } from "@/lib/paths";
import { setCartLineQty, writeCartLines } from "@/lib/cart-lines";
import { BackToWebsite } from "@/components/BackToWebsite";
import { CartCheckoutExtras, type CheckoutPreview } from "@/components/cart/CartCheckoutExtras";
import { CartDeliveryAddress } from "@/components/cart/CartDeliveryAddress";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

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
  const ready = useHydrated();
  const cartLines = useCartLines(restaurant.slug);
  const order = usePlacedOrder(restaurant.slug);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [address, setAddress] = useState("");
  const [pay, setPay] = useState<PayChoice | null>(null);
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [previewFor, setPreviewFor] = useState(0);

  const lines = useMemo(
    () =>
      cartLines.flatMap((line) => {
        const item = restaurant.items.find((entry) => entry.id === line.itemId);
        if (!item) return [];
        const chosen = (item.modifiers || []).filter((modifier) => line.modifiers.includes(modifier.id));
        const price = item.price + chosen.reduce((sum, modifier) => sum + modifier.price, 0);
        const name = chosen.length > 0 ? `${item.name} (${chosen.map((modifier) => modifier.name).join(", ")})` : item.name;
        return [{ key: line.key, item, count: line.qty, price, name, modifiers: line.modifiers }];
      }),
    [restaurant.items, cartLines],
  );
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.count, 0);
  const livePreview = preview && previewFor === subtotal ? preview : null;
  const tax = livePreview ? livePreview.taxAmount : Math.round((subtotal * (restaurant.gstPercent || 0)) / 100);
  const total = livePreview ? livePreview.total : subtotal + tax;

  function change(key: string, next: number) {
    writeCartLines(restaurant.slug, setCartLineQty(cartLines, key, next));
  }

  async function placeOrder() {
    if (placing) return;
    const cleanName = name.trim();
    const cleanPhone = phone.replace(/\s/g, "");
    const cleanEmail = email.trim();
    if (!restaurant.tableActive) {
      setError("This table QR is not active.");
      return;
    }
    if (!restaurant.takeaway && !restaurant.delivery && !restaurant.table) {
      setError("Scan the table QR to place a dine-in order.");
      return;
    }
    if (!restaurant.acceptingOrders) {
      setError("Restaurant is closed. New orders are paused.");
      return;
    }
    if (lines.length === 0) {
      setError("Add something from the menu first.");
      return;
    }
    if (cleanName.length < 2) {
      setError(restaurant.takeaway || restaurant.delivery ? "Enter the name for this order." : "Enter the name for this table.");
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
    const cleanAddress = address.replace(/\s+/g, " ").trim();
    if (restaurant.delivery && cleanAddress.length < 8) {
      setError("Enter the full delivery address.");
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
      table: restaurant.table,
      tableLabel: restaurant.tableLabel,
      channel: restaurant.delivery ? "delivery" : restaurant.takeaway ? "takeaway" : "dinein",
      address: restaurant.delivery ? cleanAddress.slice(0, 180) : undefined,
      lines: lines.map((line) => ({
        id: line.item.id,
        name: line.name,
        qty: line.count,
        price: line.price,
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
          takeaway: restaurant.takeaway === true,
          delivery: restaurant.delivery === true,
          address: restaurant.delivery ? cleanAddress.slice(0, 180) : "",
          id: draft.id,
          pay: draft.pay,
          name: draft.name,
          phone: draft.phone,
          email: draft.email,
          note: draft.note,
          couponCode: livePreview ? couponCode : "",
          redeemPoints: livePreview ? redeemPoints : 0,
          lines: lines.map((line) => ({ id: line.item.id, qty: line.count, modifiers: line.modifiers })),
          total: draft.total,
        }),
      });
      const data = await safeReadJson<{
        order?: PlacedOrder & { id: string; placedAt: number; kitchen?: PlacedOrder["kitchen"]; table?: string | null };
      }>(response);
      if (!response.ok || !data?.ok || !data.order) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't place the order. Try again."));
        setPlacing(false);
        return;
      }
      const placed: PlacedOrder = {
        ...draft,
        id: data.order.id,
        placedAt: data.order.placedAt || draft.placedAt,
        kitchen: data.order.kitchen || "received",
        table: data.order.table ?? restaurant.table,
        tableLabel: data.order.tableLabel || draft.tableLabel,
        channel: data.order.channel || draft.channel,
        address: data.order.address || draft.address,
        lines: data.order.lines || draft.lines,
        total: data.order.total ?? draft.total,
      };
      clearShot(restaurant.slug);
      writeOrder(restaurant.slug, placed);
      writeCartLines(restaurant.slug, []);
      setPlacing(false);
      if (pay === "now") setPaying(true);
    } catch (err) {
      setError(friendlyFetchError(err));
      setPlacing(false);
    }
  }

  if (!ready) return <div className="min-h-dvh bg-white" />;

  if (paying && order?.pay === "now" && lines.length === 0) {
    return (
      <PayNow
        restaurant={restaurant}
        menuPath={menuPath}
        cartPath={cartHref(restaurant.slug, restaurant.table, restaurant.takeaway, restaurant.delivery)}
        trackPath={trackPath}
        onBack={() => setPaying(false)}
      />
    );
  }

  if (lines.length === 0 && order && orderOnTable(order, restaurant)) {
    return (
      <OrderDone
        slug={restaurant.slug}
        order={order}
        successPath={successPath}
        trackPath={trackPath}
        onPay={() => setPaying(true)}
        onMore={() => {
          clearOrder(restaurant.slug);
          router.push(menuPath);
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <div className="flex items-center justify-between gap-3">
          <Link href={menuPath} className="text-sm font-medium text-neutral-600">
            ← Menu
          </Link>
          <BackToWebsite className="text-sm font-medium text-neutral-600" />
        </div>
        <p className="mt-4 text-sm text-neutral-500">{restaurant.tableLabel}</p>
        <h1 className="text-2xl font-semibold tracking-tight">Your order</h1>
        {!restaurant.takeaway && !restaurant.delivery && !restaurant.table ? (
          <p className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
            Scan the table QR to place a dine-in order.
          </p>
        ) : null}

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
                <li key={line.key} className="flex items-center gap-3 rounded-2xl border border-neutral-200 p-3">
                  <Image
                    src={line.item.image}
                    alt=""
                    width={64}
                    height={64}
                    unoptimized={line.item.image.startsWith("/api/")}
                    className="h-16 w-16 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{line.name}</p>
                    <p className="text-sm text-neutral-500">{formatRupee(line.price)}</p>
                  </div>
                  <QtyControl
                    count={line.count}
                    onAdd={() => change(line.key, line.count + 1)}
                    onRemove={() => change(line.key, line.count - 1)}
                  />
                </li>
              ))}
            </ul>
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
            {restaurant.delivery ? <CartDeliveryAddress value={address} onChange={setAddress} /> : null}
            <CartCheckoutExtras
              slug={restaurant.slug}
              phone={phone}
              subtotal={subtotal}
              gstPercent={restaurant.gstPercent || 0}
              preview={livePreview}
              onPreview={(next, code, points) => {
                setPreview(next);
                setPreviewFor(subtotal);
                setCouponCode(code);
                setRedeemPoints(points);
              }}
            />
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
              <PayButton
                selected={pay === "later"}
                onClick={() => setPay("later")}
                title="Pay Later"
                detail={restaurant.delivery ? "Pay on delivery" : restaurant.takeaway ? "Pay at pickup" : "Pay at the table"}
              />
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
