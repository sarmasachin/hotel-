"use client";

import { useEffect, useState } from "react";
import type { HotelPricingSettings, SeasonalRateRule } from "@/lib/hotel-pricing";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export function HotelOwnerPricingForm({ slug }: { slug: string }) {
  const [weekendPercent, setWeekendPercent] = useState("0");
  const [rules, setRules] = useState<SeasonalRateRule[]>([]);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [percent, setPercent] = useState("20");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/hotel-owner/pricing?slug=${encodeURIComponent(slug)}`, {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = await safeReadJson<{ pricing?: HotelPricingSettings }>(res);
        if (res.ok && data?.ok && data.pricing) {
          setWeekendPercent(String(data.pricing.weekendPercent || 0));
          setRules(data.pricing.seasonalRates || []);
        }
      } catch {
        // leave default values
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug]);

  function addRule() {
    if (!name.trim() || !startDate || !endDate) {
      setError("Enter a rule name, start date, and end date.");
      return;
    }
    if (endDate < startDate) {
      setError("End date must be on or after the start date.");
      return;
    }
    setError("");
    setRules((current) => [
      ...current,
      {
        id: `sr_${Date.now().toString(36)}`,
        name: name.trim(),
        startDate,
        endDate,
        percent: Math.round(Number(percent) || 0),
      },
    ]);
    setName("");
    setStartDate("");
    setEndDate("");
    setPercent("20");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setOk("");
    try {
      const response = await fetch("/api/hotel-owner/pricing", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({
          slug,
          weekendPercent: Number(weekendPercent || 0),
          seasonalRates: rules,
        }),
      });
      const data = await safeReadJson<{ pricing?: HotelPricingSettings }>(response);
      if (!response.ok || !data?.ok || !data.pricing) {
        setError(responseError(response, data, "Couldn't save pricing rules."));
        return;
      }
      setWeekendPercent(String(data.pricing.weekendPercent));
      setRules(data.pricing.seasonalRates);
      setOk("Weekend & seasonal pricing saved.");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="ho-card space-y-4 p-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Weekend &amp; seasonal pricing</h2>
        <p className="mt-1 text-sm text-[#8b93a7]">
          Automatically adjust room rates for Fri/Sat nights or peak/off-season date ranges (manual stay rate overrides still win).
        </p>
      </div>

      <label className="block max-w-xs text-sm text-[#5d6578]">
        Weekend adjustment % (Fri &amp; Sat nights)
        <input
          type="number"
          min={-50}
          max={200}
          value={weekendPercent}
          onChange={(e) => setWeekendPercent(e.target.value)}
          className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
        />
      </label>

      <div className="space-y-2 rounded-2xl border border-[#eceef5] bg-[#f7f8fc] p-4">
        <p className="text-sm font-semibold text-[#1f2430]">Add seasonal rate rule</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Diwali Peak" className="h-10 rounded-xl border border-[#eceef5] bg-white px-3 text-sm" />
          <input type="date" value={startDate} aria-label="Rule start date" onChange={(e) => setStartDate(e.target.value)} className="h-10 rounded-xl border border-[#eceef5] bg-white px-3 text-sm" />
          <input type="date" value={endDate} aria-label="Rule end date" onChange={(e) => setEndDate(e.target.value)} className="h-10 rounded-xl border border-[#eceef5] bg-white px-3 text-sm" />
          <input type="number" min={-50} max={200} value={percent} onChange={(e) => setPercent(e.target.value)} placeholder="% (+25 or -15)" className="h-10 rounded-xl border border-[#eceef5] bg-white px-3 text-sm" />
          <button type="button" onClick={addRule} className="ho-btn-ghost h-10">
            Add rule
          </button>
        </div>
      </div>

      {rules.length > 0 ? (
        <ul className="space-y-2">
          {rules.map((rule) => (
            <li key={rule.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eceef5] px-3 py-2 text-sm">
              <span>
                <b>{rule.name}</b> · {rule.startDate} to {rule.endDate} ·{" "}
                <span className={rule.percent >= 0 ? "text-[#7c5cfc] font-semibold" : "text-[#1f9d63] font-semibold"}>
                  {rule.percent >= 0 ? `+${rule.percent}%` : `${rule.percent}%`}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setRules((current) => current.filter((r) => r.id !== rule.id))}
                className="text-xs font-semibold text-red-600"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {ok ? <HoNotice tone="ok">{ok}</HoNotice> : null}
      <button type="submit" disabled={busy} className="ho-btn">
        {busy ? "Saving…" : "Save pricing rules"}
      </button>
    </form>
  );
}
