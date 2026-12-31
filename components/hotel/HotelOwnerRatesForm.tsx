"use client";

import { useState } from "react";
import { hotelRoomTypeOptions, type HotelRoomType } from "@/lib/demo-hotel";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export type HotelRateSettings = {
  roomRates: Record<HotelRoomType, number>;
  gstPercent: number;
  gstin: string;
};

export function HotelOwnerRatesForm({
  slug,
  settings,
  onSaved,
}: {
  slug: string;
  settings: HotelRateSettings;
  onSaved: (next: HotelRateSettings) => void;
}) {
  const [rates, setRates] = useState(settings.roomRates);
  const [gstPercent, setGstPercent] = useState(String(settings.gstPercent));
  const [gstin, setGstin] = useState(settings.gstin);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setOk("");
    try {
      const response = await fetch("/api/hotel-owner/settings", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({
          slug,
          roomRates: rates,
          gstPercent: Number(gstPercent),
          gstin,
        }),
      });
      const data = await safeReadJson<{ settings?: HotelRateSettings }>(response);
      if (!response.ok || !data?.ok || !data.settings) {
        setError(responseError(response, data, "Couldn't save room rates and GST right now. Please try again."));
      } else {
        const next = {
          roomRates: data.settings.roomRates,
          gstPercent: data.settings.gstPercent,
          gstin: data.settings.gstin || "",
        };
        setRates(next.roomRates);
        setGstPercent(String(next.gstPercent));
        setGstin(next.gstin);
        onSaved(next);
        setOk("Room rates and GST saved.");
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void save(event)} className="ho-card p-5">
      <h2 className="text-lg font-semibold tracking-tight">Room rates and GST</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">
        These nightly rates apply when a stay bill has no room override. GST is calculated on the bill subtotal.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {hotelRoomTypeOptions.map((type) => (
          <label key={type} className="block text-sm text-[#5d6578]">
            {type} nightly rate
            <input
              type="number"
              min={500}
              max={200000}
              required
              value={rates[type]}
              onChange={(event) => setRates((current) => ({ ...current, [type]: Number(event.target.value) }))}
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
            />
          </label>
        ))}
        <label className="block text-sm text-[#5d6578]">
          GST %
          <input
            type="number"
            min={0}
            max={28}
            required
            value={gstPercent}
            onChange={(event) => setGstPercent(event.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-sm text-[#5d6578]">
          GSTIN
          <input
            value={gstin}
            maxLength={15}
            onChange={(event) => setGstin(event.target.value.toUpperCase())}
            placeholder="Optional 15-character GSTIN"
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
      </div>
      {error ? (
        <div className="mt-3">
          <HoNotice tone="error">{error}</HoNotice>
        </div>
      ) : null}
      {ok ? (
        <div className="mt-3">
          <HoNotice tone="ok">{ok}</HoNotice>
        </div>
      ) : null}
      <button type="submit" disabled={busy} className="ho-btn mt-5">
        {busy ? "Saving…" : "Save rates and GST"}
      </button>
    </form>
  );
}
