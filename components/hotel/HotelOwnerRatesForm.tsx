"use client";

import { useState } from "react";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
import { hotelRoomTypeOptions, type HotelRoomType } from "@/lib/demo-hotel";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export type HotelRateSettings = {
  roomRates: Record<HotelRoomType, number>;
  gstPercent: number;
  gstin: string;
  upiId?: string;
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
  const [upiId, setUpiId] = useState(settings.upiId || "");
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
          upiId,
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
          upiId: data.settings.upiId || "",
        };
        setRates(next.roomRates);
        setGstPercent(String(next.gstPercent));
        setGstin(next.gstin);
        setUpiId(next.upiId);
        onSaved(next);
        setOk("Room rates, GST & UPI ID saved.");
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "mt-1.5 h-11 w-full rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3.5 text-sm font-semibold text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12";

  return (
    <form onSubmit={(event) => void save(event)} className="rounded-3xl border border-[#e8ecf4] bg-white p-6 shadow-[0_10px_30px_rgba(19,22,43,0.04)] md:p-7">
      <div className="border-b border-[#eef1f7] pb-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#6d5efc]">Billing &amp; Tax</p>
        <h3 className="mt-1 text-xl font-bold text-[#13162b]">Room rates &amp; GST configuration</h3>
        <p className="mt-0.5 text-sm text-[#64748b]">Default nightly tariff per room type plus GST applied automatically on invoices, emails, and PDFs.</p>
      </div>

      <div className="mt-5 rounded-2xl border border-indigo-200 bg-gradient-to-br from-[#f6f4ff] to-white p-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4f46e5]">GST &amp; Tax Details</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
            GST Rate (%)
            <input type="number" min={0} max={28} required value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} className={inputCls} />
            <span className="mt-1 block text-[11px] font-normal normal-case text-[#64748b]">Applies to stay bills, PDF invoices &amp; restaurant menu orders (0–28%).</span>
          </label>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
            GSTIN Number
            <input value={gstin} maxLength={15} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="e.g. 02ABCDE1234F1Z5" className={inputCls} />
            <span className="mt-1 block text-[11px] font-normal normal-case text-[#64748b]">Optional 15-character tax ID printed on every invoice &amp; PDF.</span>
          </label>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
            Restaurant UPI ID
            <input value={upiId} maxLength={96} onChange={(e) => setUpiId(e.target.value)} placeholder="e.g. hotel@okaxis" className={inputCls} />
            <span className="mt-1 block text-[11px] font-normal normal-case text-[#64748b]">Used for Pay Now QR on table, takeaway &amp; delivery orders.</span>
          </label>
        </div>
      </div>

      <div className="mt-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#475569]">Base nightly room rates (INR)</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hotelRoomTypeOptions.map((type) => (
            <label key={type} className="block rounded-2xl border border-[#e8ecf4] bg-[#fbfcfe] p-3.5 text-xs font-bold uppercase tracking-wider text-[#475569]">
              {type}
              <input
                type="number"
                min={500}
                max={200000}
                required
                value={rates[type]}
                onChange={(event) => setRates((current) => ({ ...current, [type]: Number(event.target.value) }))}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#dbe2ee] bg-white px-3 text-sm font-bold text-[#13162b] outline-none focus:border-[#6d5efc] focus:ring-4 focus:ring-[#6d5efc]/12"
              />
            </label>
          ))}
        </div>
      </div>

      {error ? <div className="mt-4"><HoNotice tone="error">{error}</HoNotice></div> : null}
      {ok ? <div className="mt-4"><HoNotice tone="ok">{ok}</HoNotice></div> : null}

      <div className="mt-6 flex justify-end border-t border-[#eef1f7] pt-4">
        <button type="submit" disabled={busy} className="inline-flex h-11 items-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-6 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(109,94,252,0.28)] transition hover:opacity-95 disabled:opacity-60">
          {busy ? "Saving…" : "Save rates & GST"}
        </button>
      </div>
    </form>
  );
}
