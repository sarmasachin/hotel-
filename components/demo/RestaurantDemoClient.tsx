"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatDemoInr, QORMENU_RESTAURANT_DEMO, type DemoDish } from "@/lib/qormenu-demo-data";

type Diet = "all" | "veg" | "nonveg";
type PlacedOrder = { id: string; lines: { dish: DemoDish; qty: number }[]; subtotal: number; gst: number; total: number; stage: number };
const STAGES = ["Received", "Preparing", "Ready", "Served"] as const;

export function RestaurantDemoClient() {
  const demo = QORMENU_RESTAURANT_DEMO;
  const seqRef = useRef(1001);
  const [category, setCategory] = useState<string>("All");
  const [diet, setDiet] = useState<Diet>("all");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [toast, setToast] = useState("");

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast((cur) => (cur === message ? "" : cur)), 2800);
  }

  function updateQty(id: string, delta: number) {
    setCart((prev) => {
      const next = (prev[id] || 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return demo.items.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (diet === "veg" && !item.veg) return false;
      if (diet === "nonveg" && item.veg) return false;
      if (q && !`${item.name} ${item.category} ${item.description}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [category, demo.items, diet, query]);

  const cartLines = useMemo(
    () => demo.items.filter((item) => (cart[item.id] || 0) > 0).map((dish) => ({ dish, qty: cart[dish.id] })),
    [cart, demo.items],
  );
  const cartCount = cartLines.reduce((sum, line) => sum + line.qty, 0);
  const subtotal = cartLines.reduce((sum, line) => sum + line.dish.price * line.qty, 0);
  const gst = Math.round((subtotal * demo.gstPercent) / 100);
  const total = subtotal + gst;

  function placeDemoOrder() {
    if (cartLines.length === 0) return;
    const id = `QM-${seqRef.current}`;
    seqRef.current += 1;
    setOrder({
      id,
      lines: cartLines,
      subtotal,
      gst,
      total,
      stage: 0,
    });
    setCart({});
    setCartOpen(false);
    showToast("Demo order placed — no real order was sent.");
  }

  return (
    <div className="qmd-page">
      <header className="qmd-topbar">
        <div className="qmd-topbar-inner">
          <div className="qmd-brand">
            <Image src="/qormenu-mark.svg" alt="" width={36} height={36} />
            <div>
              <strong>{demo.name}</strong>
              <span>{demo.tableLabel}</span>
            </div>
          </div>
          <div className="qmd-top-actions">
            <Link href="/" className="qmd-link-pill">
              ← Home
            </Link>
            <Link href="/demo/hotel" className="qmd-link-pill">
              Hotel demo
            </Link>
            <button type="button" className="qmd-cart-btn" onClick={() => setCartOpen(true)}>
              Cart ({cartCount})
            </button>
          </div>
        </div>
      </header>

      <main className="qmd-wrap">
        <section className="qmd-hero">
          <Image src="/menu/special-veg-thali.jpg" alt="QorMenu Restaurant sample menu" fill priority className="qmd-hero-img" sizes="1120px" />
          <div className="qmd-hero-body">
            <p className="qmd-kicker">QorMenu · Live Restaurant Demo</p>
            <h1>{demo.name}</h1>
            <p>{demo.tagline}. Browse dishes, filter veg/non-veg, test quick service calls, add to cart, and track a sample kitchen ticket.</p>
          </div>
        </section>

        <section className="qmd-panel" aria-label="Quick table service">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-sm text-[#0f241c]">Quick table service</strong>
              <p className="text-xs text-[#6b6358]">Preview instant requests guests send from Table 12.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {demo.quickServices.map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  className="qmd-link-pill"
                  onClick={() => showToast(`Demo: ${svc.label} — ${svc.detail}.`)}
                >
                  {svc.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {order ? (
          <section className="qmd-panel" aria-label="Demo order tracker">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#6b6358]">Sample ticket · {order.id}</p>
                <strong className="text-lg text-[#0f241c]">Status: {STAGES[order.stage]}</strong>
              </div>
              <div className="flex flex-wrap gap-2">
                {order.stage < STAGES.length - 1 ? (
                  <button
                    type="button"
                    className="qmd-cart-btn"
                    onClick={() => setOrder((cur) => (cur ? { ...cur, stage: cur.stage + 1 } : null))}
                  >
                    Next kitchen stage
                  </button>
                ) : null}
                <button type="button" className="qmd-link-pill" onClick={() => setOrder(null)}>
                  Clear
                </button>
              </div>
            </div>
            <div className="qmd-steps">
              {STAGES.map((label, index) => (
                <div key={label} className={`qmd-step ${index <= order.stage ? "is-done" : ""}`}>
                  {label}
                </div>
              ))}
            </div>
            <p className="text-xs text-[#6b6358]">
              {order.lines.map((line) => `${line.qty}× ${line.dish.name}`).join(", ")} · Total {formatDemoInr(order.total)} (incl. {demo.gstPercent}% GST) · Demo preview only.
            </p>
          </section>
        ) : null}

        <div className="qmd-toolbar">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dishes (paneer, naan, chai...)"
            aria-label="Search demo menu"
            className="qmd-search"
          />
          <div className="flex gap-2">
            {(
              [
                ["all", "All"],
                ["veg", "Veg"],
                ["nonveg", "Non-veg"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`qmd-chip ${diet === key ? "is-active" : ""}`}
                onClick={() => setDiet(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="qmd-chips" role="tablist" aria-label="Menu categories">
          {demo.categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              className={`qmd-chip ${category === cat ? "is-active" : ""}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <section className="qmd-grid" aria-label="Menu items">
          {filtered.map((item) => {
            const qty = cart[item.id] || 0;
            return (
              <article key={item.id} className="qmd-card">
                <div className="qmd-card-img">
                  <Image src={item.image} alt={item.name} fill sizes="(max-width: 640px) 100vw, 280px" />
                </div>
                <div className="qmd-card-body">
                  <div className="qmd-card-head">
                    <h3>{item.name}</h3>
                    <span className={`qmd-diet ${item.veg ? "" : "is-nonveg"}`} aria-label={item.veg ? "Veg" : "Non-veg"} />
                  </div>
                  <p>{item.description}</p>
                  <div className="qmd-card-foot">
                    <span className="qmd-price">{formatDemoInr(item.price)}</span>
                    {qty > 0 ? (
                      <div className="qmd-stepper">
                        <button type="button" aria-label={`Remove ${item.name}`} onClick={() => updateQty(item.id, -1)}>
                          −
                        </button>
                        <span className="text-sm font-bold">{qty}</span>
                        <button type="button" aria-label={`Add ${item.name}`} onClick={() => updateQty(item.id, 1)}>
                          +
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="qmd-add-btn" onClick={() => updateQty(item.id, 1)}>
                        Add
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        {filtered.length === 0 ? (
          <p className="qmd-panel text-center text-sm text-[#6b6358]">No dishes match that filter. Try another search.</p>
        ) : null}
      </main>

      {cartOpen ? (
        <div className="qmd-modal-backdrop" role="dialog" aria-modal="true" aria-label="Demo cart" onClick={() => setCartOpen(false)}>
          <div className="qmd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ece4d6]">
              <div>
                <strong className="text-lg text-[#0f241c]">Your demo order</strong>
                <p className="text-xs text-[#6b6358]">{demo.name} · {demo.tableLabel}</p>
              </div>
              <button type="button" className="qmd-link-pill" onClick={() => setCartOpen(false)}>
                Close
              </button>
            </div>
            {cartLines.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6b6358]">Your cart is empty. Add a dish to preview checkout.</p>
            ) : (
              <>
                <div className="py-2">
                  {cartLines.map(({ dish, qty }) => (
                    <div key={dish.id} className="qmd-row">
                      <span>
                        <strong>{dish.name}</strong>
                        <span className="block text-xs text-[#6b6358]">{formatDemoInr(dish.price)} each</span>
                      </span>
                      <div className="flex items-center gap-3">
                        <div className="qmd-stepper">
                          <button type="button" onClick={() => updateQty(dish.id, -1)}>−</button>
                          <span className="text-xs font-bold">{qty}</span>
                          <button type="button" onClick={() => updateQty(dish.id, 1)}>+</button>
                        </div>
                        <span className="w-16 text-right font-semibold">{formatDemoInr(dish.price * qty)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#ece4d6] pt-3 pb-4 text-sm">
                  <div className="qmd-row"><span>Subtotal</span><span>{formatDemoInr(subtotal)}</span></div>
                  <div className="qmd-row"><span>GST ({demo.gstPercent}%)</span><span>{formatDemoInr(gst)}</span></div>
                  <div className="qmd-row"><strong>Total</strong><strong>{formatDemoInr(total)}</strong></div>
                </div>
                <button type="button" className="qmd-btn-primary" onClick={placeDemoOrder}>
                  Place demo order
                </button>
                <p className="mt-2 text-center text-xs text-[#6b6358]">Preview only — no payment or real order is created.</p>
              </>
            )}
          </div>
        </div>
      ) : null}

      {toast ? <div className="qmd-toast" role="status">{toast}</div> : null}
    </div>
  );
}
