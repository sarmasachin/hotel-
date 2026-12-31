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

  async function apply() {
    setError("");
    const redeemPoints = Math.max(0, Math.round(Number(points) || 0));
    if (!code.trim() && redeemPoints === 0) {
      onPreview(null, "", 0);
      return;
    }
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
    }
  }

  const tax = preview ? preview.taxAmount : Math.round((subtotal * gstPercent) / 100);
  const total = preview ? preview.total : subtotal + tax;

  return (
    <div className="mt-4 space-y-3">
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Coupon code"
          className="h-11 rounded-xl border border-neutral-300 px-3 text-sm"
        />
        <button type="button" onClick={() => void apply()} className="h-11 rounded-full border border-neutral-900 px-4 text-sm font-semibold">
          Apply
        </button>
      </div>
      <label className="block text-sm text-neutral-600">
        Loyalty points
        <input
          value={points}
          onChange={(event) => setPoints(event.target.value)}
          type="number"
          min={0}
          placeholder="0"
          className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
        />
      </label>
      {preview?.loyaltyBalance ? <p className="text-xs text-neutral-500">{preview.loyaltyBalance} points available</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <div className="space-y-1 text-sm">
        <p className="flex items-center justify-between"><span>Items</span><span>{formatRupee(subtotal)}</span></p>
        {preview?.couponDiscount ? <p className="flex items-center justify-between"><span>Coupon</span><span>-{formatRupee(preview.couponDiscount)}</span></p> : null}
        {preview?.loyaltyDiscount ? <p className="flex items-center justify-between"><span>Points</span><span>-{formatRupee(preview.loyaltyDiscount)}</span></p> : null}
        {tax > 0 ? <p className="flex items-center justify-between"><span>GST {gstPercent}%</span><span>{formatRupee(tax)}</span></p> : null}
        <p className="flex items-center justify-between text-base font-semibold"><span>Total</span><span>{formatRupee(total)}</span></p>
      </div>
    </div>
  );
}
