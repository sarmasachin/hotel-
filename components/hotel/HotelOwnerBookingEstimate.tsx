"use client";

import { useEffect, useState } from "react";
import { formatHotelRupee } from "@/lib/demo-hotel";
import { calculateNightlyStayPreview, type SeasonalRateRuleLike } from "@/lib/hotel-pricing-calc";
import { safeReadJson } from "@/lib/hotel-owner-error";

type QuoteConfig = {
  roomRates: Record<string, number>;
  gstPercent: number;
  weekendPercent: number;
  seasonalRates: SeasonalRateRuleLike[];
};

export function HotelOwnerBookingEstimate({
  slug,
  roomType,
  checkIn,
  checkOut,
  advance,
}: {
  slug: string;
  roomType: string;
  checkIn: string;
  checkOut: string;
  advance: number;
}) {
  const [config, setConfig] = useState<QuoteConfig | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const [setRes, prRes] = await Promise.all([
          fetch(`/api/hotel-owner/settings?slug=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" }),
          fetch(`/api/hotel-owner/pricing?slug=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" }),
        ]);
        const setData = await safeReadJson<{ settings?: { roomRates?: Record<string, number>; gstPercent?: number } }>(setRes);
        const prData = await safeReadJson<{ pricing?: { weekendPercent?: number; seasonalRates?: SeasonalRateRuleLike[] } }>(prRes);
        if (setRes.ok && setData?.ok && setData.settings) {
          setConfig({
            roomRates: setData.settings.roomRates || {},
            gstPercent: typeof setData.settings.gstPercent === "number" ? setData.settings.gstPercent : 5,
            weekendPercent: prData?.ok && prData.pricing?.weekendPercent ? prData.pricing.weekendPercent : 0,
            seasonalRates: prData?.ok && Array.isArray(prData.pricing?.seasonalRates) ? prData.pricing.seasonalRates : [],
          });
        }
      } catch {
        // leave estimate hidden if unavailable
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug]);

  if (!config) return null;
  const baseRate = config.roomRates[roomType] || config.roomRates.Standard || 2999;
  const quote = calculateNightlyStayPreview({
    baseRate,
    checkIn,
    checkOut,
    weekendPercent: config.weekendPercent,
    seasonalRates: config.seasonalRates,
    gstPercent: config.gstPercent,
  });
  if (!quote) return null;
  const balance = Math.max(0, quote.grandTotal - Math.max(0, Math.round(advance || 0)));

  return (
    <div className="mt-3 rounded-xl border border-[#eceef5] bg-[#f7f8fc] px-3.5 py-3 text-xs text-[#3d4556]">
      <p className="font-semibold text-[#1f2430]">
        Estimated total: {formatHotelRupee(quote.grandTotal)}
        {quote.dynamic ? (
          <span className="ml-2 rounded-full bg-[#f3efff] px-2 py-0.5 text-[11px] font-bold text-[#7c5cfc]">
            Dynamic rate
          </span>
        ) : null}
      </p>
      <p className="mt-1 text-[#6b7386]">
        {quote.nights} night(s) × avg {formatHotelRupee(quote.avgRate)} = {formatHotelRupee(quote.subtotal)} + GST ({config.gstPercent}%) {formatHotelRupee(quote.gst)}
        {advance > 0 ? ` · Est. balance ${formatHotelRupee(balance)}` : ""}
      </p>
    </div>
  );
}
