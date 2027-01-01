"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { ExecutiveRange, HotelExecutiveData } from "@/lib/hotel-executive-types";
import { buildWhatsAppUrl } from "@/lib/hotel-whatsapp";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import {
  PaymentSplitDonut,
  PeakHourBars,
  SmoothRevenueChart,
  StatusMixDonut,
} from "@/components/hotel/HotelOwnerCharts";
import { HotelOwnerAnalyticsHero } from "@/components/hotel/HotelOwnerAnalyticsHero";
import { HotelOwnerAnalyticsInsights } from "@/components/hotel/HotelOwnerAnalyticsInsights";
import {
  computeAnalyticsInsights,
  exportAnalyticsCsv,
  formatAnaSyncTime,
  printAnalyticsSummary,
} from "@/components/hotel/hotel-analytics-utils";
import { IconWhatsApp } from "@/components/hotel/HotelOwnerGuestIcons";
import { HoNotice, HoPill } from "@/components/hotel/HotelOwnerUi";

function initials(name: string) {
  const words = (name || "G").replace(/[^A-Za-z0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || "GU").slice(0, 2).toUpperCase();
}

export function HotelOwnerAnalyticsPanel({
  slug,
  onOpenGuests,
}: {
  slug: string;
  onOpenGuests?: () => void;
}) {
  const [range, setRange] = useState<ExecutiveRange>("7d");
  const [chartMode, setChartMode] = useState<"chart" | "table">("chart");
  const [data, setData] = useState<HotelExecutiveData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);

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
      setLastSyncedAt(Date.now());
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }, [slug, range]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const insights = useMemo(() => (data ? computeAnalyticsInsights(data) : null), [data]);

  const handleExport = () => {
    if (!data) return;
    exportAnalyticsCsv(data, slug);
    showToast("Analytics CSV exported");
  };

  const handlePrint = () => {
    if (!data) return;
    if (!printAnalyticsSummary(data, slug.replace(/-/g, " ").toUpperCase())) {
      setError("Couldn't open the analytics print view.");
    }
  };

  return (
    <div className="min-w-0 space-y-5">
      <HotelOwnerAnalyticsHero
        range={range}
        data={data}
        loading={busy}
        lastSyncedLabel={formatAnaSyncTime(lastSyncedAt)}
        onRange={setRange}
        onRefresh={() => void load()}
        onExport={handleExport}
        onPrint={handlePrint}
        onOpenGuests={onOpenGuests}
      />

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      {!data || !insights ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-[22px] bg-[#eef1f7]" />
          <div className="h-44 animate-pulse rounded-[22px] bg-[#eef1f7]" />
        </div>
      ) : (
        <>
          <HotelOwnerAnalyticsInsights
            insights={insights}
            roomRevenue={data.roomRevenue}
            roomServiceRevenue={data.roomServiceRevenue}
            peakLabel={data.peakLabel}
            peakOrders={data.peakOrders}
          />

          <div className="grid min-w-0 gap-4 xl:grid-cols-[1.65fr_1fr]">
            <section className="ho-ana-card min-w-0">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold tracking-tight text-[#13162b]">Revenue trend</h2>
                  <p className="text-xs text-[#8b93a7]">
                    Total revenue (indigo) vs room service (emerald dashed).
                  </p>
                </div>
                <div className="inline-flex rounded-full border border-[#e7ebf4] bg-[#f3f5fb] p-0.5" role="group" aria-label="Revenue view">
                  <button
                    type="button"
                    onClick={() => setChartMode("chart")}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      chartMode === "chart" ? "bg-[#13162b] text-white shadow-sm" : "text-[#64748b]"
                    }`}
                  >
                    Chart
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode("table")}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      chartMode === "table" ? "bg-[#13162b] text-white shadow-sm" : "text-[#64748b]"
                    }`}
                  >
                    Daily table
                  </button>
                </div>
              </div>

              {chartMode === "chart" ? (
                <SmoothRevenueChart points={data.dailyTrend} />
              ) : (
                <div className="max-h-[260px] overflow-auto rounded-xl border border-[#eef1f8]">
                  <table className="ho-table w-full min-w-[440px]">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th className="text-right">Rooms</th>
                        <th className="text-right">Room Service</th>
                        <th className="text-right">Total</th>
                        <th className="text-right">Orders</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...data.dailyTrend].reverse().map((pt) => (
                        <tr key={pt.date}>
                          <td className="font-semibold text-[#334155]">{pt.date}</td>
                          <td className="text-right tabular-nums text-[#64748b]">{formatRupee(pt.roomRevenue)}</td>
                          <td className="text-right tabular-nums text-emerald-700">{formatRupee(pt.roomServiceRevenue)}</td>
                          <td className="text-right font-bold tabular-nums text-[#13162b]">{formatRupee(pt.totalRevenue)}</td>
                          <td className="text-right tabular-nums text-[#64748b]">{pt.orders}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="ho-ana-card">
              <h2 className="text-base font-bold tracking-tight text-[#13162b]">Payment collection split</h2>
              <p className="mb-4 text-xs text-[#8b93a7]">
                Exact Cash, UPI &amp; Card collected (includes split bills).
              </p>
              <PaymentSplitDonut cash={data.payments.cash} upi={data.payments.upi} card={data.payments.card} />
            </section>
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <section className="ho-ana-card">
              <h2 className="text-base font-bold tracking-tight text-[#13162b]">Today’s order status</h2>
              <p className="mb-4 text-xs text-[#8b93a7]">Live kitchen queue breakdown.</p>
              <StatusMixDonut slices={data.statusSlices} />
            </section>

            <section className="ho-ana-card">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold tracking-tight text-[#13162b]">Peak kitchen hours</h2>
                  <p className="text-xs text-[#8b93a7]">
                    {data.peakOrders > 0
                      ? `Busiest at ${data.peakLabel} (${data.peakOrders} order${data.peakOrders === 1 ? "" : "s"})`
                      : "No room-service orders in this period yet."}
                  </p>
                </div>
                {data.peakLabel && data.peakOrders > 0 ? <HoPill tone="ok">Peak {data.peakLabel}</HoPill> : null}
              </div>
              <PeakHourBars points={data.peakHours} />
            </section>
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <section className="ho-ana-card">
              <h2 className="text-base font-bold tracking-tight text-[#13162b]">Top room-service items</h2>
              <p className="mb-3 text-xs text-[#8b93a7]">Ranked by revenue share this period.</p>
              {data.topItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#8b93a7]">No item sales in this range yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.topItems.map((item, idx) => (
                    <li key={item.name} className="rounded-2xl border border-[#eef1f8] bg-[#f9faff] p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-bold text-[#13162b]">
                          <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#13162b] text-[10px] font-extrabold text-white">
                            {idx + 1}
                          </span>
                          {item.name}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-[#334155]">
                          {formatRupee(item.sales)} · {item.qty} sold ({item.sharePercent}%)
                        </span>
                      </div>
                      <progress className="ho-share-bar" max={100} value={item.sharePercent} aria-label={`${item.name} share`} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="ho-ana-card">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold tracking-tight text-[#13162b]">Top guests (CRM)</h2>
                  <p className="text-xs text-[#8b93a7]">Highest-value &amp; repeat guests.</p>
                </div>
                {onOpenGuests ? (
                  <button type="button" onClick={onOpenGuests} className="text-xs font-bold text-[#6d5efc] hover:text-[#4f46e5]">
                    Open directory →
                  </button>
                ) : null}
              </div>
              {data.topGuests.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#8b93a7]">No guests recorded yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.topGuests.map((guest) => (
                    <li key={guest.key} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#eef1f8] bg-[#f9faff] px-3.5 py-2.5 transition hover:border-[#c7d2fe] hover:bg-white">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="ho-ana-avatar" aria-hidden>{initials(guest.name)}</span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#13162b]">
                            <span className="truncate">{guest.name}</span>
                            {guest.repeat ? <HoPill tone="ok">Repeat</HoPill> : null}
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            {guest.totalStays} stay{guest.totalStays === 1 ? "" : "s"} · Last {guest.lastRoom}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold tabular-nums text-[#13162b]">
                          {formatRupee(guest.totalSpent)}
                        </span>
                        {guest.phone ? (
                          <a
                            href={buildWhatsAppUrl(guest.phone, `Hello ${guest.name}, thank you for staying with us! We'd love to welcome you back soon.`)}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`WhatsApp ${guest.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#bbf7d0] bg-[#f0fdf4] text-[#166534] hover:bg-[#dcfce7]"
                          >
                            <IconWhatsApp className="h-3.5 w-3.5" />
                          </a>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      {toast ? (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[60] rounded-full bg-[#13162b] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_14px_32px_rgba(15,23,42,0.3)]">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
