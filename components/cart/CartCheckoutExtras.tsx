"use client";

import { useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import { friendlyFetchError } from "@/lib/app-error";

export type CheckoutPreview = {
  couponCode: string;
  couponDiscount: number;
  loyaltyDiscount: number;
  loyaltyPoints: number;
  loyaltyBalance: number;
  taxAmount: number;
  total: number;
};

export function CartCheckoutExtras({
  slug,
  phone,
  subtotal,
  gstPercent,
  preview,
  onPreview,
}: {
  slug: string;
  phone: string;
  subtotal: number;
  gstPercent: number;
  preview: CheckoutPreview | null;
  onPreview: (preview: CheckoutPreview | null, couponCode: string, redeemPoints: number) => void;
}) {
  const [code, setCode] = useState("");
  const [points, setPoints] = useState("");
  const [error, setError] = useState("");
  const [applying, setApplying] = useState(false);

  async function apply() {
    setError("");
    const redeemPoints = Math.max(0, Math.round(Number(points) || 0));
    if (!code.trim() && redeemPoints === 0) {
      onPreview(null, "", 0);
      return;
    }
    setApplying(true);
    try {
      const response = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, code, phone, subtotal, redeemPoints }),
      });
      const data = (await response.json()) as CheckoutPreview & { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error || "Could not apply this offer.");
        onPreview(null, "", 0);
        return;
      }
      onPreview(
        {
          couponCode: data.couponCode,
          couponDiscount: data.couponDiscount,
          loyaltyDiscount: data.loyaltyDiscount,
          loyaltyPoints: data.loyaltyPoints,
          loyaltyBalance: data.loyaltyBalance,
          taxAmount: data.taxAmount,
          total: data.total,
        },
        data.couponCode || code.trim().toUpperCase(),
        data.loyaltyPoints,
      );
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setApplying(false);
    }
  }

  const tax = preview ? preview.taxAmount : Math.round((subtotal * gstPercent) / 100);
  const total = preview ? preview.total : subtotal + tax;
  const savings = (preview?.couponDiscount || 0) + (preview?.loyaltyDiscount || 0);

  return (
    <div className="space-y-3.5">
      <div>
        <label className="cafe-cart-label" htmlFor="cafe-coupon-input">
          Coupon code
        </label>
        <div className="mt-1.5 grid grid-cols-[1fr_auto] items-center gap-2">
          <input
            id="cafe-coupon-input"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Enter promo code"
            className="cafe-cart-input mt-0 uppercase tracking-wide"
          />
          <button
            type="button"
            onClick={() => void apply()}
            disabled={applying}
            className="cafe-cart-apply-btn"
          >
            {applying ? "…" : "Apply"}
          </button>
        </div>
        {preview?.couponCode ? (
          <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#cfe2d6] bg-[#eef7f1] px-2.5 py-0.5 text-[11px] font-bold text-[#1d5c3f]">
            <span aria-hidden>✓</span> {preview.couponCode} applied
          </p>
        ) : null}
      </div>

      <label className="cafe-cart-label">
        Loyalty points
        <input
          value={points}
          onChange={(event) => setPoints(event.target.value)}
          type="number"
          min={0}
          placeholder="0"
          className="cafe-cart-input tabular-nums"
        />
      </label>
      {preview?.loyaltyBalance ? (
        <p className="-mt-1.5 text-[11.5px] font-semibold text-[#8a5c2a]">
          {preview.loyaltyBalance} points available to redeem
        </p>
      ) : null}

      {error ? <p className="cafe-cart-error">{error}</p> : null}

      <div className="cafe-cart-receipt space-y-1.5 text-[13px] text-[#5b4837]">
        <p className="flex items-center justify-between">
          <span>Items subtotal</span>
          <span className="font-semibold tabular-nums text-[#1f1712]">{formatRupee(subtotal)}</span>
        </p>
        {preview?.couponDiscount ? (
          <p className="flex items-center justify-between text-[#1d5c3f]">
            <span className="font-semibold">Coupon savings</span>
            <span className="font-bold tabular-nums">−{formatRupee(preview.couponDiscount)}</span>
          </p>
        ) : null}
        {preview?.loyaltyDiscount ? (
          <p className="flex items-center justify-between text-[#1d5c3f]">
            <span className="font-semibold">Loyalty points</span>
            <span className="font-bold tabular-nums">−{formatRupee(preview.loyaltyDiscount)}</span>
          </p>
        ) : null}
        {tax > 0 ? (
          <p className="flex items-center justify-between">
            <span>GST ({gstPercent}%)</span>
            <span className="font-semibold tabular-nums text-[#1f1712]">{formatRupee(tax)}</span>
          </p>
        ) : null}
        <p className="cafe-cart-receipt-total">
          <span>Total payable</span>
          <span>{formatRupee(total)}</span>
        </p>
        {savings > 0 ? (
          <p className="pt-1 text-right text-[11px] font-bold text-[#1d5c3f]">
            You save {formatRupee(savings)} on this order
          </p>
        ) : null}
      </div>
    </div>
  );
}
