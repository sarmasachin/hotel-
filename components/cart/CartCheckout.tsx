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
import { CartTableNotice, PayButton, QtyControl } from "@/components/cart/CartCheckoutParts";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";
import "@/app/[slug]/cafe-cart.css";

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
  const itemCount = lines.reduce((sum, line) => sum + line.count, 0);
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
      setError(
        restaurant.isHotelVenue
          ? "Please select your dining table, or switch to Takeaway / Home delivery."
          : "Scan the table QR to place a dine-in order.",
      );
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
      lines: lines.map((line) => ({ id: line.item.id, name: line.name, qty: line.count, price: line.price })),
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

  if (!ready) return <div className="cafe-cart-root" />;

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
    <div className="cafe-cart-root">
      <div className="mx-auto min-h-dvh w-full max-w-lg pb-28">
        <header className="cafe-cart-hero">
          <div className="flex items-center justify-between gap-2">
            <Link href={menuPath} className="cafe-cart-nav-pill">
              ← Menu
            </Link>
            <BackToWebsite className="cafe-cart-nav-pill" />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="cafe-cart-mode-pill">{restaurant.tableLabel}</span>
              <h1 className="cafe-cart-title mt-2">Your order</h1>
            </div>
            {itemCount > 0 ? (
              <span className="rounded-full border border-[#e3d5c1] bg-[#fffdf9] px-3 py-1 text-[11.5px] font-bold text-[#6b5642] tabular-nums">
                {itemCount} {itemCount === 1 ? "item" : "items"} · {formatRupee(subtotal)}
              </span>
            ) : null}
          </div>

          {!restaurant.takeaway && !restaurant.delivery && !restaurant.table ? (
            <CartTableNotice
              restaurant={restaurant}
              onSelectHref={(href) => {
                setError("");
                router.replace(href);
              }}
            />
          ) : null}
        </header>

        <main className="space-y-4 px-4 pt-5">
          {lines.length === 0 ? (
            <div className="cafe-cart-card py-10 text-center">
              <p className="font-serif text-lg font-bold text-[#1f1712]">Your cart is empty</p>
              <p className="mt-1 text-xs text-[#7c6a57]">Explore freshly crafted dishes and add your favourites.</p>
              <Link
                href={menuPath}
                className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-[#1f1712] px-6 text-xs font-bold uppercase tracking-wider text-[#fbf7f0]"
              >
                Explore menu
              </Link>
            </div>
          ) : (
            <>
              <section>
                <div className="cafe-cart-section-head">
                  <h2 className="cafe-cart-section-title">Selected dishes</h2>
                  <span className="cafe-cart-section-rule" aria-hidden />
                  <Link href={menuPath} className="text-[11.5px] font-bold text-[#8a5c2a] hover:underline">
                    + Add more
                  </Link>
                </div>
                <ul className="space-y-2.5">
                  {lines.map((line) => (
                    <li key={line.key} className="cafe-cart-item">
                      <Image
                        src={line.item.image}
                        alt={line.name}
                        width={68}
                        height={68}
                        unoptimized={line.item.image.startsWith("/api/")}
                        className="h-[68px] w-[68px] shrink-0 rounded-2xl border border-[#ece2d3] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14.5px] font-bold tracking-tight text-[#1f1712]">{line.name}</p>
                        <p className="cafe-cart-price mt-0.5">
                          {formatRupee(line.price * line.count)}
                          {line.count > 1 ? (
                            <span className="ml-1.5 font-sans text-[11px] font-medium text-[#7c6a57]">
                              ({formatRupee(line.price)} each)
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <QtyControl
                        count={line.count}
                        onAdd={() => change(line.key, line.count + 1)}
                        onRemove={() => change(line.key, line.count - 1)}
                      />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="cafe-cart-card space-y-3.5">
                <div className="cafe-cart-section-head mb-0">
                  <h2 className="cafe-cart-section-title">For the kitchen</h2>
                  <span className="cafe-cart-section-rule" aria-hidden />
                </div>
                <label className="cafe-cart-label">
                  Name
                  <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} autoComplete="name" placeholder="Your full name" className="cafe-cart-input" />
                </label>
                <label className="cafe-cart-label">
                  Mobile
                  <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="numeric" autoComplete="tel" maxLength={10} placeholder="10-digit mobile number" className="cafe-cart-input tabular-nums" />
                </label>
                <label className="cafe-cart-label">
                  Email (optional)
                  <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" maxLength={80} placeholder="For digital receipt" className="cafe-cart-input" />
                </label>
                {restaurant.delivery ? <CartDeliveryAddress value={address} onChange={setAddress} /> : null}
                <label className="cafe-cart-label">
                  Note for the kitchen
                  <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={120} placeholder="Less spicy, no onion, extra chutney…" className="cafe-cart-input" />
                </label>
              </section>

              <section className="cafe-cart-card">
                <div className="cafe-cart-section-head">
                  <h2 className="cafe-cart-section-title">Offers &amp; bill summary</h2>
                  <span className="cafe-cart-section-rule" aria-hidden />
                </div>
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
              </section>

              <section className="cafe-cart-card">
                <div className="cafe-cart-section-head">
                  <h2 className="cafe-cart-section-title">How will you pay?</h2>
                  <span className="cafe-cart-section-rule" aria-hidden />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <PayButton
                    selected={pay === "later"}
                    onClick={() => setPay("later")}
                    title="Pay Later"
                    detail={restaurant.delivery ? "Pay on delivery" : restaurant.takeaway ? "Pay at pickup" : "Pay at the table"}
                  />
                  <PayButton selected={pay === "now"} onClick={() => setPay("now")} title="Pay Now" detail="Staff confirms UPI" />
                </div>
              </section>

              {error ? <p className="cafe-cart-error" role="alert">{error}</p> : null}
            </>
          )}
        </main>
      </div>

      {lines.length > 0 ? (
        <div className="cafe-cart-cta-wrap">
          <div className="mx-auto w-full max-w-lg">
            <button type="button" onClick={() => void placeOrder()} disabled={placing} className="cafe-cart-cta">
              <span>{placing ? "Placing order…" : "Place order →"}</span>
              <span className="font-serif text-[15.5px] font-bold text-[#f0d7a7] tabular-nums">{formatRupee(total)}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
