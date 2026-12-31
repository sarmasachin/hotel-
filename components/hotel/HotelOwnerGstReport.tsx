"use client";

import { useCallback, useEffect, useState } from "react";
import { formatHotelRupee } from "@/lib/demo-hotel";
import {
  hotelGstReportCsv,
  printHotelGstReport,
  type GstReportRange,
  type HotelGstReport,
} from "@/lib/hotel-gst-report-csv";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import { HoNotice, HoPill } from "@/components/hotel/HotelOwnerUi";

export function HotelOwnerGstReport({ slug, hotelName }: { slug: string; hotelName?: string }) {
  const [range, setRange] = useState<GstReportRange>("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [report, setReport] = useState<HotelGstReport | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const params = new URLSearchParams({ slug, range });
      if (range === "custom") {
        if (from) params.set("from", from);
        if (to) params.set("to", to);
      }
      const res = await fetch(`/api/hotel-owner/gst-report?${params.toString()}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ report?: HotelGstReport }>(res);
      if (!res.ok || !data?.ok || !data.report) {
        setError(responseError(res, data, "Couldn't load the GST report right now."));
        return;
      }
      setReport(data.report);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }, [slug, range, from, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [load]);

  function downloadCsv() {
    if (!report) return;
    const blob = new Blob([hotelGstReportCsv(report)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gst-report-${report.from}-to-${report.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="ho-card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">GST &amp; revenue report</h3>
          <p className="mt-1 text-sm text-[#8b93a7]">
            Date-range summary in IST for accounting and CA filing.
            {report ? ` Showing ${report.from} to ${report.to}.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["7d", "7 days"],
              ["30d", "30 days"],
              ["month", "This month"],
              ["custom", "Custom"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setRange(id)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                range === id ? "bg-[#7c5cfc] text-white" : "bg-[#f4f6fb] text-[#5d6578]"
              }`}
            >
              {label}
            </button>
          ))}
          <button type="button" disabled={!report} onClick={downloadCsv} className="ho-btn-ghost ho-btn-sm">
            Download GST CSV
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={() => {
              if (report && !printHotelGstReport(hotelName || "Hotel", report)) {
                setError("Couldn't open the GST report print view.");
              }
            }}
            className="ho-btn ho-btn-sm"
          >
            Print report
          </button>
        </div>
      </div>

      {range === "custom" ? (
        <div className="flex flex-wrap gap-2">
          <input type="date" value={from} aria-label="GST report from date" onChange={(e) => setFrom(e.target.value)} className="h-10 rounded-xl border border-[#eceef5] px-3 text-sm" />
          <input type="date" value={to} aria-label="GST report to date" onChange={(e) => setTo(e.target.value)} className="h-10 rounded-xl border border-[#eceef5] px-3 text-sm" />
        </div>
      ) : null}

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      {report ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-[#f7f8fc] px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8b93a7]">Taxable subtotal</p>
              <p className="mt-1 text-xl font-bold">{report.taxableSubtotalLabel}</p>
              <p className="text-xs text-[#8b93a7]">{report.billsCount} settled bill(s)</p>
            </div>
            <div className="rounded-2xl bg-[#f7f8fc] px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8b93a7]">GST collected</p>
              <p className="mt-1 text-xl font-bold">{report.gstTotalLabel}</p>
              <p className="text-xs text-[#8b93a7]">Discounts {report.discountTotalLabel}</p>
            </div>
            <div className="rounded-2xl bg-[#f7f8fc] px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8b93a7]">Grand total</p>
              <p className="mt-1 text-xl font-bold">{report.grandTotalLabel}</p>
              <p className="text-xs text-[#8b93a7]">Room bills</p>
            </div>
            <div className="rounded-2xl bg-[#f7f8fc] px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8b93a7]">Room service</p>
              <p className="mt-1 text-xl font-bold">{report.roomServiceSalesLabel}</p>
              <p className="text-xs text-[#8b93a7]">{report.roomServiceOrders} order(s)</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <HoPill tone="ok">Cash {formatHotelRupee(report.payments.cash)}</HoPill>
            <HoPill tone="brand">UPI {formatHotelRupee(report.payments.upi)}</HoPill>
            <HoPill tone="info">Card {formatHotelRupee(report.payments.card)}</HoPill>
          </div>

          {report.days.length === 0 ? (
            <p className="text-sm text-[#8b93a7]">{busy ? "Loading…" : "No settled bills or room-service orders in this date range."}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="ho-table min-w-[680px]">
                <thead>
                  <tr>
                    <th>Date (IST)</th>
                    <th>Bills</th>
                    <th>Taxable</th>
                    <th>Discount</th>
                    <th>GST</th>
                    <th>Total</th>
                    <th>RS Sales</th>
                  </tr>
                </thead>
                <tbody>
                  {report.days.map((day) => (
                    <tr key={day.date}>
                      <td className="font-semibold">{day.date}</td>
                      <td>{day.bills}</td>
                      <td>{formatHotelRupee(day.taxableSubtotal)}</td>
                      <td>{formatHotelRupee(day.discount)}</td>
                      <td>{formatHotelRupee(day.tax)}</td>
                      <td className="font-semibold">{formatHotelRupee(day.grandTotal)}</td>
                      <td>{formatHotelRupee(day.roomServiceSales)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
