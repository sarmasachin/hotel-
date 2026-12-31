"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  formatHotelRupee, formatRoomServiceServes, type DemoHotel,
} from "@/lib/demo-hotel";
import {
  cartLines, clearHotelOrder, hotelScope, pruneRoomCart,
  readHotelCart, writeHotelCart, writeHotelOrder, type HotelPlacedOrder,
} from "@/lib/hotel-cart";
import { RoomServiceCheckout } from "@/components/hotel/RoomServiceCheckout";
import { RoomServiceSuccess } from "@/components/hotel/RoomServiceSuccess";
import { QtyControl } from "@/components/hotel/RoomServiceQty";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";
import type { StayPhase } from "@/lib/hotel-stay";

export function RoomServicePanel({
  hotel, unlockSession, onBack, onStayEnded, resetKey = 0,
}: {
  hotel: DemoHotel; unlockSession: string; onBack: () => void; onStayEnded?: (phase: StayPhase) => void; resetKey?: number;
}) {
  const scope = hotelScope(hotel.slug, hotel.roomToken, hotel.stayId);
  const [mealTab, setMealTab] = useState("Breakfast");
  const mealTabs = useMemo(() => [...hotel.serviceCategories, "Menu"], [hotel.serviceCategories]);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);
  const [order, setOrder] = useState<HotelPlacedOrder | null>(null);
  /* --- Order OTP state (commented out — restore when enabling order OTP later) ---
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpHint, setOtpHint] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [otpBusy, setOtpBusy] = useState(false);
  --- End Order OTP state --- */

  useEffect(() => {
    const start = window.setTimeout(() => {
      setQty(readHotelCart(scope));
      setOrder(null);
      setCheckout(false);
      /* --- Order OTP reset (commented out — restore when enabling order OTP later) ---
      setOtpStep(false);
      setOtpCode("");
      setOtpHint("");
      setDemoCode("");
      --- End Order OTP reset --- */
      setError("");
      setReady(true);
    }, 0);
    return () => window.clearTimeout(start);
  }, [scope, resetKey]);

  useEffect(() => {
    const start = window.setTimeout(() => setQty((current) => pruneRoomCart(scope, hotel.serviceItems, current)), 0);
    return () => window.clearTimeout(start);
  }, [hotel.serviceItems, scope]);

  const items = useMemo(() => {
    if (mealTab === "Menu") return hotel.serviceItems;
    return hotel.serviceItems.filter((item) => item.category === mealTab);
  }, [hotel.serviceItems, mealTab]);

  const lines = useMemo(() => cartLines(hotel.serviceItems, qty), [hotel.serviceItems, qty]);
  const itemCount = lines.reduce((sum, line) => sum + line.count, 0);
  const total = lines.reduce((sum, line) => sum + line.item.price * line.count, 0);

  function change(id: string, next: number) {
    const target = hotel.serviceItems.find((item) => item.id === id);
    if (target?.soldOut && next > 0) return;
    setQty((current) => {
      const copy = { ...current };
      if (next <= 0) delete copy[id];
      else copy[id] = Math.min(next, 20);
      writeHotelCart(scope, copy);
      return copy;
    });
  }

  /* --- Order OTP send handler (commented out — restore when enabling order OTP later) ---
  async function sendOrderOtp() {
    if (otpBusy || placing) return;
    if (hotel.roomServiceOpen === false) {
      setError("Room service is closed right now. Please call reception.");
      return;
    }
    if (lines.length === 0) {
      setError("Add something from the menu first.");
      return;
    }
    setOtpBusy(true);
    setError("");
    setDemoCode("");
    try {
      const res = await fetch("/api/hotel/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: hotel.slug,
          token: hotel.roomToken,
          purpose: "order",
          unlockSession,
        }),
      });
      const data = await safeReadJson<{ emailedTo?: string;
        demoCode?: string; }>(res);
      if (!res.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't send OTP."));
        return;
      }
      setOtpHint(`Code sent to ${data.emailedTo || hotel.guestEmail}`);
      if (data.demoCode) setDemoCode(data.demoCode);
      setOtpStep(true);
      setOtpCode("");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setOtpBusy(false);
    }
  }
  --- End Order OTP send handler --- */

  async function placeOrder() {
    if (placing) return;
    if (hotel.roomServiceOpen === false) {
      setError("Room service is closed right now. Please call reception.");
      return;
    }
    if (lines.length === 0) {
      setError("Add something from the menu first.");
      return;
    }
    setPlacing(true);
    setError("");
    try {
      /* --- Order OTP verify step (commented out — restore when enabling order OTP later) ---
      if (!/^\d{6}$/.test(otpCode)) {
        setError("Enter the 6-digit OTP from your email.");
        return;
      }
      const res = await fetch("/api/hotel/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: hotel.slug,
          token: hotel.roomToken,
          purpose: "order",
          code: otpCode,
          unlockSession,
        }),
      });
      const data = await safeReadJson<object>(res);
      if (!res.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, "Wrong OTP."));
        return;
      }
      --- End Order OTP verify step --- */
      const placeRes = await fetch("/api/hotel/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: hotel.slug,
          token: hotel.roomToken,
          unlockSession,
          note: note.trim().slice(0, 120),
          lines: lines.map((line) => ({ id: line.item.id, qty: line.count })),
        }),
      });
      const placeData = await safeReadJson<{
        stayPhase?: StayPhase;
        order?: {
          id: string;
          name: string;
          phone: string;
          note: string;
          tableLabel: string;
          lines: { id: string; name: string; qty: number; price: number }[];
          total: number;
          placedAt?: number;
        };
      }>(placeRes);
      if (placeData?.stayPhase && placeData.stayPhase !== "active") {
        onStayEnded?.(placeData.stayPhase);
        return;
      }
      if (!placeRes.ok || !placeData?.ok || !placeData.order) {
        setError(friendlyAppError(placeData?.error, placeRes.status, "Couldn't place this order. Please try again."));
        return;
      }
      const placed: HotelPlacedOrder = {
        id: placeData.order.id,
        name: placeData.order.name,
        phone: placeData.order.phone,
        email: hotel.guestEmail,
        note: placeData.order.note,
        roomLabel: placeData.order.tableLabel || hotel.roomLabel,
        lines: placeData.order.lines,
        total: placeData.order.total,
        placedAt: typeof placeData.order.placedAt === "number" ? placeData.order.placedAt : Date.now(),
      };
      writeHotelOrder(scope, placed);
      writeHotelCart(scope, {});
      setQty({});
      setOrder(placed);
      setCheckout(false);
      /* --- Order OTP cleanup (commented out — restore when enabling order OTP later) ---
      setOtpStep(false);
      setOtpCode("");
      setDemoCode("");
      --- End Order OTP cleanup --- */
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setPlacing(false);
    }
  }

  if (!ready) return <div className="mt-5 min-h-40" />;

  if (order && itemCount === 0 && !checkout) {
    return (
      <RoomServiceSuccess
        order={order}
        reception={hotel.reception}
        prepTimeLabel={hotel.prepTimeLabel}
        onOrderMore={() => {
          clearHotelOrder(scope);
          setOrder(null);
          setCheckout(false);
        }}
        onMenu={() => {
          clearHotelOrder(scope);
          setOrder(null);
          setCheckout(false);
        }}
      />
    );
  }

  if (checkout) {
    return (
      <RoomServiceCheckout
        hotel={hotel}
        lines={lines}
        total={total}
        note={note}
        error={error}
        placing={placing}
        onBack={() => setCheckout(false)}
        onNote={setNote}
        onChange={change}
        onPlaceOrder={() => void placeOrder()}
        /* --- Order OTP props (commented out — restore when enabling order OTP later) ---
        otpStep={otpStep}
        otpCode={otpCode}
        otpHint={otpHint}
        demoCode={demoCode}
        otpBusy={otpBusy}
        onOtpCode={setOtpCode}
        onSendOtp={sendOrderOtp}
        --- End Order OTP props --- */
      />
    );
  }

  return (
    <div className={`hr-sans mt-5 ${itemCount > 0 ? "pb-24" : "pb-4"}`}>
      <p className="hr-display text-center text-2xl font-semibold tracking-tight text-white">
        {hotel.guestName}
      </p>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="hr-display text-xl font-medium tracking-tight text-[#f4efe6]">Room service</p>
        <button
          type="button"
          onClick={onBack}
          className="text-sm font-semibold text-[#c4a574] underline underline-offset-4"
        >
          ← Back
        </button>
      </div>
      <p className="mt-2 text-sm leading-6 text-[#d8d0c4]">To {hotel.roomLabel} · {hotel.name} menu</p>

      <div
        className="mt-5 -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="Room service menu"
      >
        {mealTabs.map((name) => {
          const selected = mealTab === name;
          return (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setMealTab(name)}
              className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold ${
                selected
                  ? "bg-[#c4a574] text-[#1a1510]"
                  : "border border-[#f4efe6]/35 bg-transparent text-[#f4efe6]"
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>

      <ul className="mt-5 space-y-3">
        {items.length === 0 ? (
          <li className="text-sm text-[#d8d0c4]">Nothing in this tab yet.</li>
        ) : (
          items.map((entry, index) => {
            const count = qty[entry.id] ?? 0;
            return (
              <li key={entry.id} className="rounded-2xl border border-[#f4efe6]/15 bg-black/25 p-3">
                <div className="flex gap-3">
                  <Image
                    src={entry.image}
                    alt={entry.name}
                    width={112}
                    height={112}
                    unoptimized={entry.image.startsWith("/api/")}
                    className="h-28 w-28 shrink-0 rounded-xl object-cover"
                    priority={index < 2}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-5 text-[#f4efe6]">{entry.name}</p>
                    {entry.detail ? (
                      <p className="mt-1 text-sm leading-5 text-[#d8d0c4]">{entry.detail}</p>
                    ) : null}
                    <p className="mt-1 text-xs font-medium text-[#c4a574]">
                      {formatRoomServiceServes(entry.serves)}
                      {mealTab === "Menu" ? ` · ${entry.category}` : ""}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <p className="font-semibold text-[#f4efe6]">{formatHotelRupee(entry.price)}</p>
                      {entry.soldOut ? (
                        <span className="text-sm font-semibold text-[#d8d0c4]">Sold out</span>
                      ) : count === 0 ? (
                        <button
                          type="button"
                          onClick={() => change(entry.id, 1)}
                          className="h-10 shrink-0 rounded-full border border-[#c4a574] px-5 text-sm font-semibold text-[#c4a574]"
                        >
                          Add
                        </button>
                      ) : (
                        <QtyControl
                          count={count}
                          onAdd={() => change(entry.id, count + 1)}
                          onRemove={() => change(entry.id, count - 1)}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })
        )}
      </ul>

      {itemCount > 0 ? (
        <div className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-[#f4efe6]/15 bg-[#0f1419]/95 px-5 py-3 backdrop-blur">
          <button
            type="button"
            onClick={() => setCheckout(true)}
            className="flex h-12 w-full items-center justify-between rounded-full bg-[#c4a574] px-5 text-sm font-semibold text-[#1a1510]"
          >
            <span>
              {itemCount} {itemCount === 1 ? "item" : "items"} · View order
            </span>
            <span>{formatHotelRupee(total)}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
