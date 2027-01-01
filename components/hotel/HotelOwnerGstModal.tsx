"use client";

import { useEffect, useState } from "react";
import {
  hotelGstReportCsv,
  printHotelGstReport,
  type GstReportRange,
  type HotelGstReport,
} from "@/lib/hotel-gst-report-csv";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import { formatBillInr } from "@/components/hotel/hotel-bills-utils";
import { IconPrinter } from "@/components/hotel/HotelOwnerBillsIcons";
import { IconClose, IconDownload } from "@/components/hotel/HotelOwnerGuestIcons";

const RANGE_OPTIONS: { key: Exclude<GstReportRange, "custom">; label: string }[] = [
  { key: "7d", label: "Last 7 days" },
  { key: "month", label: "This month" },
  { key: "30d", label: "Last 30 days" },
];

export function HotelOwnerGstModal({
  slug,
  hotelName,
  onClose,
}: {
  slug: string;
  hotelName: string;
  onClose: () => void;
}) {
  const [range, setRange] = useState<Exclude<GstReportRange, "custom">>("month");
  const [report, setReport] = useState<HotelGstReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/hotel-owner/gst-report?slug=${encodeURIComponent(slug)}&range=${range}`, {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then(async (res) => {
        const data = await safeReadJson<{ report?: HotelGstReport }>(res);
        if (cancelled) return;
        if (!res.ok || !data?.ok || !data.report) {
          setError(responseError(res, data, "Couldn't load GST summary right now."));
          return;
        }
        setReport(data.report);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(friendlyFetchError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, range]);

  const handleDownloadCsv = () => {
    if (!report) return;
    const csv = hotelGstReportCsv(report);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gst-report-${report.from}-to-${report.to}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="GST Summary">
      <div className="absolute inset-0 bg-[#0f172a]/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden />

      <div className="ho-bills-modal-panel relative z-10 w-full max-w-2xl overflow-hidden rounded-3xl border border-white/20 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 bg-gradient-to-br from-[#0f1224] via-[#1c2142] to-[#31226b] px-6 py-5 text-white">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-200/90">
              Tax &amp; Accounting · {hotelName}
            </p>
            <h3 className="mt-1 text-xl font-bold tracking-tight">GST Summary Report</h3>
            {report ? (
              <p className="mt-0.5 text-xs text-slate-300">
                {report.from} to {report.to} · {report.billsCount} settled invoice{report.billsCount === 1 ? "" : "s"}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GST summary"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-center gap-2">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  if (range === opt.key) return;
                  setLoading(true);
                  setRange(opt.key);
                }}
                className={`h-8 rounded-full px-3.5 text-xs font-semibold transition ${
                  range === opt.key
                    ? "bg-[#13162b] text-white"
                    : "border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:bg-[#eef2f7]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          ) : null}

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-20 animate-pulse rounded-2xl bg-[#f1f5f9]" />
              ))}
            </div>
          ) : report ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <StatBox label="Gross subtotal" value={formatBillInr(report.grossSubtotal)} />
                <StatBox label="Discounts" value={`-${formatBillInr(report.discountTotal)}`} tone="emerald" />
                <StatBox label="Taxable value" value={formatBillInr(report.taxableSubtotal)} />
                <StatBox label="GST collected" value={formatBillInr(report.gstTotal)} tone="indigo" />
                <StatBox label="Grand total" value={formatBillInr(report.grandTotal)} />
                <StatBox label="Room service sales" value={formatBillInr(report.roomServiceSales)} sub={`${report.roomServiceOrders} orders`} />
              </div>

              <div className="rounded-2xl border border-[#e7ebf4] bg-[#f8fafc] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#64748b]">Payment split</p>
                <div className="mt-2.5 grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-white p-3 border border-[#eef1f7]">
                    <p className="text-[11px] font-semibold text-indigo-600">UPI</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-[#13162b]">{formatBillInr(report.payments.upi)}</p>
                  </div>
                  <div className="rounded-xl bg-white p-3 border border-[#eef1f7]">
                    <p className="text-[11px] font-semibold text-emerald-600">Cash</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-[#13162b]">{formatBillInr(report.payments.cash)}</p>
                  </div>
                  <div className="rounded-xl bg-white p-3 border border-[#eef1f7]">
                    <p className="text-[11px] font-semibold text-blue-600">Card</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-[#13162b]">{formatBillInr(report.payments.card)}</p>
                  </div>
                </div>
              </div>
            </>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={!report}
              onClick={handleDownloadCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc] disabled:opacity-50"
            >
              <IconDownload className="h-4 w-4" />
              Download CSV
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={() => {
                if (report && !printHotelGstReport(hotelName, report)) {
                  setError("Couldn't open the GST print view.");
                }
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-xs font-bold text-white shadow-[0_8px_18px_rgba(109,94,252,0.25)] hover:opacity-95 disabled:opacity-50"
            >
              <IconPrinter className="h-4 w-4" />
              Print GST Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBox({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "emerald" | "indigo";
}) {
  const valCls =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "indigo"
        ? "text-indigo-700"
        : "text-[#13162b]";
  return (
    <div className="rounded-2xl border border-[#e7ebf4] bg-white p-3.5">
      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#8b93a7]">{label}</p>
      <p className={`mt-1 text-xl font-bold tabular-nums ${valCls}`}>{value}</p>
      {sub ? <p className="mt-0.5 text-[11px] text-[#8b93a7]">{sub}</p> : null}
    </div>
  );
}
