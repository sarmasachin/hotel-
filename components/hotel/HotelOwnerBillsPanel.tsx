"use client";

import { useCallback, useEffect, useState } from "react";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { BillHistoryRecord } from "@/lib/hotel-bill-history";
import { printArchivedBill } from "@/lib/hotel-folio-print";
import { billWhatsAppUrl } from "@/lib/hotel-whatsapp";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import { HotelSendBillModal, type SendBillTarget } from "@/components/hotel/HotelSendBillModal";
import { HoEmpty, HoNotice, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";

export type HotelOwnerBillRow = {
  roomToken: string;
  roomLabel: string;
  stayPhase: string;
  guestNameMasked: string;
  grandTotalLabel: string;
  remainingLabel: string;
  remaining: number;
  settled: boolean;
  settledToday: boolean;
};

function formatStamp(iso: string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(ms));
}

function methodText(bill: BillHistoryRecord) {
  if (Array.isArray(bill.splitPayments) && bill.splitPayments.length > 0) {
    return bill.splitPayments.map((p) => `${p.method.toUpperCase()} ${formatHotelRupee(p.amount)}`).join(" + ");
  }
  return (bill.settledMethod || "paid").toUpperCase();
}

export function HotelOwnerBillsPanel({
  slug,
  hotelName,
  bills,
  onOpenStays,
}: {
  slug: string;
  hotelName: string;
  bills: HotelOwnerBillRow[];
  onOpenStays: () => void;
}) {
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [history, setHistory] = useState<BillHistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sendTarget, setSendTarget] = useState<SendBillTarget | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ slug });
      if (query.trim()) params.set("q", query.trim());
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/hotel-owner/bills?${params.toString()}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ bills?: BillHistoryRecord[] }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't load bill history right now."));
        return;
      }
      setHistory(data.bills || []);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setLoading(false);
    }
  }, [slug, query, from, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadHistory();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadHistory]);

  const open = bills.filter((bill) => bill.stayPhase === "active" && !bill.settled);
  const settledToday = bills.filter((bill) => bill.settledToday);
  const historyPager = usePagination(history, 10, `${slug}:${query}:${from}:${to}`);

  return (
    <div className="space-y-5">
      <HoPageHead
        eyebrow="Collections"
        title="Bills & history"
        detail="Track open stay bills, reprint receipts, or send any bill via WhatsApp & Gmail/Email."
        meta={`${open.length} open · ${settledToday.length} settled today · ${history.length} archived`}
        actions={
          <button type="button" onClick={onOpenStays} className="ho-btn">
            Open Stays
          </button>
        }
      />

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      <section className="space-y-3">
        <p className="ho-section-label">Active open bills</p>
        {open.length === 0 ? (
          <HoEmpty title="No open bills right now" detail="Active stays with pending balances appear here." />
        ) : (
          <ul className="space-y-3">
            {open.map((bill) => (
              <li key={bill.roomToken} className="ho-card flex flex-wrap items-center justify-between gap-3 px-4 py-4">
                <div>
                  <p className="font-semibold">{bill.roomLabel}</p>
                  <p className="mt-1 text-sm text-[#5d6578]">
                    {bill.guestNameMasked} · total {bill.grandTotalLabel}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="text-right">
                    <HoPill tone="warn">Open</HoPill>
                    <p className="mt-1 text-sm font-semibold">{bill.remainingLabel}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSendTarget({
                        slug,
                        endpoint: "/api/hotel-owner/bills",
                        roomToken: bill.roomToken,
                        hotelName,
                        roomLabel: bill.roomLabel,
                        guestName: bill.guestNameMasked,
                        grandTotalLabel: bill.grandTotalLabel,
                        remaining: bill.remaining,
                        settled: false,
                      })
                    }
                    className="inline-flex h-9 items-center rounded-full bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-3.5 text-xs font-semibold text-white shadow-[0_6px_14px_rgba(109,94,252,0.25)] transition hover:opacity-95"
                  >
                    Send bill
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ho-card space-y-4 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">Bill history</h3>
            <p className="mt-1 text-sm text-[#8b93a7]">Search past settled bills by guest name, mobile, room, or bill ID.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search guest, mobile, bill ID"
              className="h-10 min-w-[200px] rounded-xl border border-[#eceef5] px-3 text-sm"
            />
            <input
              type="date"
              value={from}
              aria-label="From date"
              onChange={(e) => setFrom(e.target.value)}
              className="h-10 rounded-xl border border-[#eceef5] px-3 text-sm"
            />
            <input
              type="date"
              value={to}
              aria-label="To date"
              onChange={(e) => setTo(e.target.value)}
              className="h-10 rounded-xl border border-[#eceef5] px-3 text-sm"
            />
            {from || to || query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFrom("");
                  setTo("");
                }}
                className="ho-btn-ghost ho-btn-sm"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>

        {loading && history.length === 0 ? (
          <p className="text-sm text-[#8b93a7]">Loading bill history…</p>
        ) : history.length === 0 ? (
          <p className="text-sm text-[#8b93a7]">No settled bills match this filter yet. Settled bills are automatically archived here.</p>
        ) : (
          <ul className="space-y-3">
            {historyPager.paged.map((bill) => (
              <li key={bill.billId} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eceef5] px-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {bill.billId} · {bill.roomLabel} · {bill.guestName || "Guest"}
                  </p>
                  <p className="mt-1 text-xs text-[#8b93a7]">
                    {formatStamp(bill.settledAt)} · {bill.nights} night(s)
                    {bill.guestPhone ? ` · ${bill.guestPhone}` : ""}
                    {bill.discount > 0 ? ` · Discount -${formatHotelRupee(bill.discount)}` : ""}
                    {` · ${methodText(bill)}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 font-semibold">{formatHotelRupee(bill.grandTotal)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!printArchivedBill(bill, hotelName)) setError("Couldn't open the bill print view.");
                    }}
                    className="ho-btn-ghost ho-btn-sm"
                  >
                    Reprint
                  </button>
                  <a
                    href={`/api/hotel-owner/bills?slug=${encodeURIComponent(slug)}&format=pdf&billId=${encodeURIComponent(bill.billId)}`}
                    className="ho-btn-ghost ho-btn-sm inline-flex items-center"
                  >
                    PDF
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      setSendTarget({
                        slug,
                        endpoint: "/api/hotel-owner/bills",
                        billId: bill.billId,
                        roomToken: bill.roomToken,
                        hotelName,
                        roomLabel: bill.roomLabel,
                        guestName: bill.guestName,
                        guestPhone: bill.guestPhone,
                        guestEmail: bill.guestEmail,
                        nights: bill.nights,
                        subtotal: bill.subtotal,
                        discount: bill.discount,
                        taxPercent: bill.taxPercent,
                        tax: bill.tax,
                        grandTotal: bill.grandTotal,
                        grandTotalLabel: formatHotelRupee(bill.grandTotal),
                        advance: bill.advance,
                        settled: true,
                        settledMethod: methodText(bill),
                        lines: bill.lines,
                      })
                    }
                    className="ho-btn-sm inline-flex items-center rounded-full bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-3.5 font-semibold text-white shadow-[0_6px_14px_rgba(109,94,252,0.22)] transition hover:opacity-95"
                  >
                    Send bill
                  </button>
                  <a
                    href={billWhatsAppUrl({
                      hotelName,
                      roomLabel: bill.roomLabel,
                      guestName: bill.guestName,
                      guestPhone: bill.guestPhone,
                      billId: bill.billId,
                      nights: bill.nights,
                      subtotal: bill.subtotal,
                      discount: bill.discount,
                      taxPercent: bill.taxPercent,
                      tax: bill.tax,
                      grandTotal: bill.grandTotal,
                      advance: bill.advance,
                      settled: true,
                      settledMethod: methodText(bill),
                      lines: bill.lines,
                    })}
                    target="_blank"
                    rel="noreferrer"
                    className="ho-btn-sm inline-flex items-center rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-3 font-semibold text-[#166534]"
                  >
                    WhatsApp
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
        {history.length > 0 ? (
          <HoPagination
            page={historyPager.page}
            pageSize={historyPager.pageSize}
            total={historyPager.total}
            totalPages={historyPager.totalPages}
            pageSizeOptions={[10, 20, 50]}
            onPage={historyPager.setPage}
            onPageSize={historyPager.setPageSize}
            itemLabel="bills"
          />
        ) : null}
      </section>

      {sendTarget ? (
        <HotelSendBillModal target={sendTarget} onClose={() => setSendTarget(null)} />
      ) : null}
    </div>
  );
}
