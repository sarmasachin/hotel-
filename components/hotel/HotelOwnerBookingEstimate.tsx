"use client";

import { useEffect, useState } from "react";
import { formatHotelRupee } from "@/lib/demo-hotel";
import { nightsBetween } from "@/lib/hotel-booking-dates";
import { safeReadJson } from "@/lib/hotel-owner-error";

export function HotelOwnerBookingEstimate({
  slug,
  checkIn,
  checkOut,
  manualRate,
  advance,
}: {
  slug: string;
  checkIn: string;
  checkOut: string;
  manualRate: string;
  advance: number;
}) {
  const [gstPercent, setGstPercent] = useState<number>(5);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/hotel-owner/settings?slug=${encodeURIComponent(slug)}`, {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = await safeReadJson<{ settings?: { gstPercent?: number } }>(res);
        if (res.ok && data?.ok && typeof data.settings?.gstPercent === "number") {
          setGstPercent(data.settings.gstPercent);
        }
      } catch {
        // Keep default GST% preview if settings fetch fails.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug]);

  const rawRate = manualRate.trim();
  const parsedRate = rawRate === "" ? 0 : Math.round(Number(rawRate));
  const nights = nightsBetween(checkIn, checkOut) || 0;

  if (!rawRate || !Number.isFinite(parsedRate) || parsedRate < 500 || parsedRate > 200000) {
    return (
      <div className="mt-3 rounded-xl border border-[#eceef5] bg-[#f7f8fc] px-3.5 py-3 text-xs text-[#6b7386]">
        Enter the price per night manually (₹500–₹2,00,000) to calculate the booking total.
      </div>
    );
  }
  if (nights < 1) return null;

  const subtotal = Math.round(parsedRate * nights);
  const gst = Math.round((subtotal * gstPercent) / 100);
  const grandTotal = subtotal + gst;
  const cleanAdvance = Math.max(0, Math.round(advance || 0));
  const balance = Math.max(0, grandTotal - cleanAdvance);

  return (
    <div className="mt-3 rounded-xl border border-[#eceef5] bg-[#f7f8fc] px-3.5 py-3 text-xs text-[#3d4556]">
      <p className="font-semibold text-[#1f2430]">
        Estimated total: {formatHotelRupee(grandTotal)}
        <span className="ml-2 rounded-full bg-[#eef2ff] px-2 py-0.5 text-[11px] font-bold text-[#4f46e5]">
          Manual rate
        </span>
      </p>
      <p className="mt-1 text-[#6b7386]">
        {nights} night(s) × {formatHotelRupee(parsedRate)} = {formatHotelRupee(subtotal)} + GST ({gstPercent}%) {formatHotelRupee(gst)}
        {cleanAdvance > 0 ? ` · Est. balance ${formatHotelRupee(balance)}` : ""}
      </p>
    </div>
  );
}
