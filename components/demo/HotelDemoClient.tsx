"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatDemoInr, QORMENU_HOTEL_DEMO, type DemoDish } from "@/lib/qormenu-demo-data";

type Tab = "service" | "requests" | "bill" | "feedback";
type DemoOrder = { id: string; lines: { dish: DemoDish; qty: number }[]; total: number };
type DemoReq = { id: string; label: string; note: string; eta: string; status: "Requested" | "In progress" | "Done" };

export function HotelDemoClient() {
  const demo = QORMENU_HOTEL_DEMO;
  const orderSeqRef = useRef(101);
  const reqSeqRef = useRef(201);
  const [tab, setTab] = useState<Tab>("service");
  const [category, setCategory] = useState<string>("All");
  const [lockedPreview, setLockedPreview] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [requests, setRequests] = useState<DemoReq[]>([]);
  const [reqNote, setReqNote] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);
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

  const filteredMenu = useMemo(
    () => demo.menu.filter((item) => category === "All" || item.category === category),
    [category, demo.menu],
  );
  const cartLines = useMemo(
    () => demo.menu.filter((item) => (cart[item.id] || 0) > 0).map((dish) => ({ dish, qty: cart[dish.id] })),
    [cart, demo.menu],
  );
  const cartCount = cartLines.reduce((sum, line) => sum + line.qty, 0);
  const cartSubtotal = cartLines.reduce((sum, line) => sum + line.dish.price * line.qty, 0);
  const foodFolioTotal = orders.reduce((sum, o) => sum + o.total, 0);
  const folioSubtotal = demo.roomNightCharge + foodFolioTotal;
  const folioGst = Math.round((folioSubtotal * demo.gstPercent) / 100);
  const folioTotal = folioSubtotal + folioGst;

  function placeRoomOrder() {
    if (cartLines.length === 0) return;
    const id = `RS-${orderSeqRef.current}`;
    orderSeqRef.current += 1;
    setOrders((prev) => [{ id, lines: cartLines, total: cartSubtotal }, ...prev]);
    setCart({});
    setCartOpen(false);
    showToast(`Demo room-service order ${id} added to sample Stay bill.`);
  }

  function sendRequest(label: string, eta: string) {
    const id = `REQ-${reqSeqRef.current}`;
    reqSeqRef.current += 1;
    setRequests((prev) => [{ id, label, note: reqNote.trim(), eta, status: "Requested" }, ...prev]);
    setReqNote("");
    showToast(`Demo request sent: ${label}`);
  }

  function advanceRequest(id: string) {
    setRequests((prev) =>
      prev.map((row) =>
        row.id !== id
          ? row
          : { ...row, status: row.status === "Requested" ? "In progress" : "Done" },
      ),
    );
  }

  async function copyWifi() {
    try {
      await navigator.clipboard.writeText(demo.wifiPassword);
      showToast(`Copied demo Wi-Fi password: ${demo.wifiPassword}`);
    } catch {
      showToast(`Demo Wi-Fi password: ${demo.wifiPassword}`);
    }
  }

  return (
    <div className="qmd-page">
      <header className="qmd-topbar">
        <div className="qmd-topbar-inner">
          <div className="qmd-brand">
            <Image src="/qormenu-mark.svg" alt="" width={36} height={36} />
            <div>
              <strong>{demo.name}</strong>
              <span>{demo.roomLabel} · {demo.roomType}</span>
            </div>
          </div>
          <div className="qmd-top-actions">
            <Link href="/" className="qmd-link-pill">
              ← Home
            </Link>
            <Link href="/demo/restaurant" className="qmd-link-pill">
              Restaurant demo
            </Link>
            <button type="button" className="qmd-link-pill" onClick={() => setLockedPreview((v) => !v)}>
              {lockedPreview ? "Open room hub" : "Preview lock"}
            </button>
            {!lockedPreview ? (
              <button type="button" className="qmd-cart-btn" onClick={() => setCartOpen(true)}>
                Tray ({cartCount})
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="qmd-wrap">
        <section className="qmd-hero">
          <Image src={demo.heroImage} alt="QorMenu Hotel sample room" fill priority className="qmd-hero-img" sizes="1120px" />
          <div className="qmd-hero-body">
            <p className="qmd-kicker">QorMenu · Live Hotel Room Demo</p>
            <h1>{demo.name}</h1>
            <p>{demo.roomLabel} · {demo.roomType} · {demo.stayLabel}. No real guest data is accessed.</p>
          </div>
        </section>

        {lockedPreview ? (
          <section className="qmd-panel mx-auto max-w-lg text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#6b6358]">OTP Lock Preview</p>
            <h2 className="mt-2 text-2xl font-bold text-[#0f241c]">Room stays locked until verified</h2>
            <p className="mt-2 text-sm text-[#6b6358]">
              In live hotels, private Wi-Fi, room service, and requests stay hidden until the guest verifies a check-in OTP.
            </p>
            <div className="mt-4 rounded-2xl border border-[#eae2d5] bg-[#f8f5ef] p-4 text-left text-sm">
              <div className="qmd-row"><span>Guest</span><strong>{demo.guestMaskedName}</strong></div>
              <div className="qmd-row"><span>Email</span><strong>{demo.guestMaskedEmail}</strong></div>
              <div className="qmd-row"><span>Wi-Fi password</span><strong>Hidden until OTP</strong></div>
            </div>
            <button type="button" className="qmd-btn-primary mt-5" onClick={() => setLockedPreview(false)}>
              Unlock demo room hub
            </button>
          </section>
        ) : (
          <>
            <section className="qmd-panel">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#6b6358]">Welcome, {demo.guestName}</p>
                  <strong className="text-base text-[#0f241c]">
                    Wi-Fi: {demo.wifiSsid} · Password: {demo.wifiPassword}
                  </strong>
                  <p className="text-xs text-[#6b6358]">Front desk: {demo.receptionExt} (sample demo values)</p>
                </div>
                <button type="button" className="qmd-link-pill" onClick={() => void copyWifi()}>
                  Copy Wi-Fi
                </button>
              </div>
            </section>

            <div className="qmd-chips" role="tablist" aria-label="Hotel guest hub tabs">
              {(
                [
                  ["service", "Room service"],
                  ["requests", `Requests (${requests.length})`],
                  ["bill", `Stay bill (${formatDemoInr(folioTotal)})`],
                  ["feedback", "Feedback"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  className={`qmd-chip ${tab === key ? "is-active" : ""}`}
                  onClick={() => setTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "service" ? (
              <>
                <div className="qmd-chips">
                  {demo.categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`qmd-chip ${category === cat ? "is-active" : ""}`}
                      onClick={() => setCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <section className="qmd-grid" aria-label="Room service menu">
                  {filteredMenu.map((item) => {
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
                                <button type="button" onClick={() => updateQty(item.id, -1)}>−</button>
                                <span className="text-sm font-bold">{qty}</span>
                                <button type="button" onClick={() => updateQty(item.id, 1)}>+</button>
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
              </>
            ) : null}

            {tab === "requests" ? (
              <section className="qmd-panel">
                <strong className="text-base text-[#0f241c]">Housekeeping &amp; room requests</strong>
                <p className="mt-1 text-xs text-[#6b6358]">Tap any option to preview how requests reach hotel staff.</p>
                <input
                  value={reqNote}
                  onChange={(e) => setReqNote(e.target.value)}
                  placeholder="Optional note (e.g., extra pillows)"
                  className="qmd-search mt-3 w-full"
                />
                <div className="qmd-grid">
                  {demo.requestOptions.map((opt) => (
                    <article key={opt.id} className="rounded-2xl border border-[#eae2d5] bg-[#f8f5ef] p-4">
                      <strong className="text-sm text-[#0f241c]">{opt.label}</strong>
                      <p className="mt-1 text-xs text-[#6b6358]">{opt.detail} · {opt.eta}</p>
                      <button type="button" className="qmd-add-btn mt-3" onClick={() => sendRequest(opt.label, opt.eta)}>
                        Request
                      </button>
                    </article>
                  ))}
                </div>
                {requests.length > 0 ? (
                  <div className="mt-5 border-t border-[#ece4d6] pt-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#6b6358]">Sample active requests</p>
                    {requests.map((r) => (
                      <div key={r.id} className="qmd-row">
                        <span>
                          <strong>{r.label}</strong> ({r.id})
                          {r.note ? <span className="block text-xs text-[#6b6358]">{r.note}</span> : null}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#0f241c]">{r.status}</span>
                          {r.status !== "Done" ? (
                            <button type="button" className="qmd-link-pill" onClick={() => advanceRequest(r.id)}>
                              Advance
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}

            {tab === "bill" ? (
              <section className="qmd-panel">
                <strong className="text-base text-[#0f241c]">Live sample stay folio</strong>
                <p className="mt-1 text-xs text-[#6b6358]">Room-service orders you place in this demo appear here automatically.</p>
                <div className="mt-3">
                  <div className="qmd-row"><span>{demo.roomLabel} · {demo.roomType} (1 night)</span><strong>{formatDemoInr(demo.roomNightCharge)}</strong></div>
                  {orders.map((o) => (
                    <div key={o.id} className="qmd-row">
                      <span>Room service {o.id} ({o.lines.map((l) => `${l.qty}× ${l.dish.name}`).join(", ")})</span>
                      <strong>{formatDemoInr(o.total)}</strong>
                    </div>
                  ))}
                  <div className="qmd-row"><span>Subtotal</span><span>{formatDemoInr(folioSubtotal)}</span></div>
                  <div className="qmd-row"><span>GST ({demo.gstPercent}%)</span><span>{formatDemoInr(folioGst)}</span></div>
                  <div className="qmd-row"><strong>Estimated total</strong><strong>{formatDemoInr(folioTotal)}</strong></div>
                </div>
              </section>
            ) : null}

            {tab === "feedback" ? (
              <section className="qmd-panel max-w-lg">
                <strong className="text-base text-[#0f241c]">Guest stay feedback (demo)</strong>
                {feedbackSent ? (
                  <div className="mt-3">
                    <p className="text-sm font-semibold text-[#16794f]">Thank you! Sample {rating}/5 rating recorded in demo mode only.</p>
                    <button type="button" className="qmd-link-pill mt-3" onClick={() => { setFeedbackSent(false); setComment(""); }}>
                      Send another preview
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 space-y-3">
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className={`qmd-chip ${star <= rating ? "is-active" : ""}`}
                          onClick={() => setRating(star)}
                        >
                          {star}★
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={3}
                      placeholder="Write a sample review..."
                      className="w-full rounded-2xl border border-[#dfd6c6] bg-white p-3 text-sm text-[#17231e]"
                    />
                    <button type="button" className="qmd-btn-primary" onClick={() => setFeedbackSent(true)}>
                      Submit demo feedback
                    </button>
                  </div>
                )}
              </section>
            ) : null}
          </>
        )}
      </main>

      {cartOpen ? (
        <div className="qmd-modal-backdrop" role="dialog" aria-modal="true" aria-label="Room service tray" onClick={() => setCartOpen(false)}>
          <div className="qmd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ece4d6]">
              <div>
                <strong className="text-lg text-[#0f241c]">Room service tray</strong>
                <p className="text-xs text-[#6b6358]">{demo.name} · {demo.roomLabel}</p>
              </div>
              <button type="button" className="qmd-link-pill" onClick={() => setCartOpen(false)}>Close</button>
            </div>
            {cartLines.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6b6358]">Your tray is empty. Add items from the menu.</p>
            ) : (
              <>
                <div className="py-2">
                  {cartLines.map(({ dish, qty }) => (
                    <div key={dish.id} className="qmd-row">
                      <span><strong>{dish.name}</strong></span>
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
                  <div className="qmd-row"><strong>Add to sample stay bill</strong><strong>{formatDemoInr(cartSubtotal)}</strong></div>
                </div>
                <button type="button" className="qmd-btn-primary" onClick={placeRoomOrder}>
                  Send demo order to room
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}

      {toast ? <div className="qmd-toast" role="status">{toast}</div> : null}
    </div>
  );
}
