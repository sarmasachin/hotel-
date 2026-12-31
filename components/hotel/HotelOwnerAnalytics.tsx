"use client";

import { useCallback, useEffect, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { ExecutiveRange, HotelExecutiveData } from "@/lib/hotel-executive-types";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import {
  PaymentSplitDonut,
  PeakHourBars,
  SmoothRevenueChart,
  StatusMixDonut,
} from "@/components/hotel/HotelOwnerCharts";
import { HoNotice, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";

export function HotelOwnerAnalyticsPanel({
  slug,
  onOpenGuests,
}: {
  slug: string;
  onOpenGuests?: () => void;
}) {
  const [range, setRange] = useState<ExecutiveRange>("7d");
  const [data, setData] = useState<HotelExecutiveData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/hotel-owner/executive?slug=${encodeURIComponent(slug)}&range=${range}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const json = await safeReadJson<{ executive?: HotelExecutiveData }>(res);
      if (!res.ok || !json?.ok || !json.executive) {
        setError(responseError(res, json, "Couldn't load executive analytics right now."));
        return;
      }
      setData(json.executive);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }, [slug, range]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <div className="min-w-0 space-y-5">
      <HoPageHead
        eyebrow="Executive insights"
        title="Analytics"
        detail="Real revenue, ADR, RevPAR, payment split, and repeat guest metrics in IST."
        meta={data ? `${data.from} to ${data.to} (${data.periodDays} days)` : busy ? "Loading…" : ""}
        actions={
          <div className="flex rounded-full bg-[#eef1f7] p-1">
            {(
              [
                ["7d", "7 Days"],
                ["30d", "30 Days"],
                ["month", "This Month"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRange(id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  range === id ? "bg-[#13162b] text-white shadow-sm" : "text-[#475569]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {!data ? (
        <div className="ho-card p-8 text-center text-sm text-[#8b93a7]">
          {busy ? "Loading real executive metrics…" : "No analytics data available yet."}
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <article className="ho-exec-kpi">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">Total revenue</p>
                <HoPill tone="brand">GST incl.</HoPill>
              </div>
              <p className="ho-exec-val">{formatRupee(data.totalRevenue)}</p>
              <p className="mt-2 text-xs text-[#64748b]">
                Rooms {formatRupee(data.roomRevenue)} · RS {formatRupee(data.roomServiceRevenue)} · GST {formatRupee(data.gstCollected)}
              </p>
            </article>

            <article className="ho-exec-kpi">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">ADR</p>
                <HoPill tone="info">Avg rate</HoPill>
              </div>
              <p className="ho-exec-val">{formatRupee(data.adr)}</p>
              <p className="mt-2 text-xs text-[#64748b]">
                {data.nightsSold} night(s) sold · {data.billsCount} settled bill(s)
              </p>
            </article>

            <article className="ho-exec-kpi">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">RevPAR</p>
                <HoPill tone="ok">Yield</HoPill>
              </div>
              <p className="ho-exec-val">{formatRupee(data.revpar)}</p>
              <p className="mt-2 text-xs text-[#64748b]">
                Per available room / night ({data.totalRooms} rooms)
              </p>
            </article>

            <article className="ho-exec-kpi">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">Repeat guests</p>
                <HoPill tone={data.discountTotal > 0 ? "warn" : "ok"}>
                  {data.discountTotal > 0 ? `Disc ${formatRupee(data.discountTotal)}` : "0% leak"}
                </HoPill>
              </div>
              <p className="ho-exec-val">{data.repeatGuestPercent}%</p>
              <p className="mt-2 text-xs text-[#64748b]">
                {data.repeatGuestsCount} repeat / {data.totalGuestsCount} total guest(s)
              </p>
            </article>
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-[1.65fr_1fr]">
            <section className="ho-card min-w-0 p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">Revenue trend</h2>
                  <p className="text-xs text-[#8b93a7]">Hover any date to compare room &amp; room-service revenue.</p>
                </div>
                <div className="flex items-center gap-3 text-xs font-semibold text-[#64748b]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#6366f1]" />
                    Total
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" />
                    Room service
                  </span>
                </div>
              </div>
              <SmoothRevenueChart points={data.dailyTrend} />
            </section>

            <section className="ho-card p-5">
              <h2 className="text-lg font-semibold tracking-tight">Payment collection split</h2>
              <p className="mb-4 text-xs text-[#8b93a7]">Exact cash, UPI &amp; card collected (includes split settlements).</p>
              <PaymentSplitDonut cash={data.payments.cash} upi={data.payments.upi} card={data.payments.card} />
            </section>
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <section className="ho-card p-5">
              <h2 className="text-lg font-semibold tracking-tight">Today’s order status</h2>
              <p className="mb-4 text-xs text-[#8b93a7]">Live kitchen queue breakdown.</p>
              <StatusMixDonut slices={data.statusSlices} />
            </section>

            <section className="ho-card p-5">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">Peak kitchen hours</h2>
                  <p className="text-xs text-[#8b93a7]">
                    {data.peakOrders > 0
                      ? `Busiest at ${data.peakLabel} (${data.peakOrders} order${data.peakOrders === 1 ? "" : "s"})`
                      : "No room-service orders in this period yet."}
                  </p>
                </div>
                {data.peakLabel ? <HoPill tone="ok">Peak {data.peakLabel}</HoPill> : null}
              </div>
              <PeakHourBars points={data.peakHours} />
            </section>
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <section className="ho-card p-5">
              <h2 className="text-lg font-semibold tracking-tight">Top room-service items</h2>
              <p className="mb-3 text-xs text-[#8b93a7]">Ranked by revenue share this period.</p>
              {data.topItems.length === 0 ? (
                <p className="py-4 text-sm text-[#8b93a7]">No item sales in this range yet.</p>
              ) : (
                <ul className="space-y-3">
                  {data.topItems.map((item, idx) => (
                    <li key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-semibold">
                          <span className="mr-2 text-[#7c5cfc]">{idx + 1}.</span>
                          {item.name}
                        </span>
                        <span className="shrink-0 tabular-nums text-[#334155]">
                          {formatRupee(item.sales)} · {item.qty} sold ({item.sharePercent}%)
                        </span>
                      </div>
                      <progress className="ho-share-bar" max={100} value={item.sharePercent} aria-label={`${item.name} share`} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="ho-card p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">Top guests (CRM)</h2>
                  <p className="text-xs text-[#8b93a7]">Highest-value &amp; repeat guests.</p>
                </div>
                {onOpenGuests ? (
                  <button type="button" onClick={onOpenGuests} className="text-xs font-semibold text-[#7c5cfc]">
                    Open directory →
                  </button>
                ) : null}
              </div>
              {data.topGuests.length === 0 ? (
                <p className="py-4 text-sm text-[#8b93a7]">No guests recorded yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.topGuests.map((guest) => (
                    <li key={guest.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eef1f7] px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                          <span className="truncate">{guest.name}</span>
                          {guest.repeat ? <HoPill tone="brand">Repeat</HoPill> : null}
                        </p>
                        <p className="text-xs text-[#8b93a7]">
                          {guest.totalStays} stay(s) · Last {guest.lastRoom}
                        </p>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-[#13162b]">
                        {formatRupee(guest.totalSpent)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
