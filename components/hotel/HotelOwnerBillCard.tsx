"use client";

import {
  billPaidPercent,
  formatBillDateTime,
  formatBillInr,
  formatBillShortDate,
  formatMethodText,
  type UnifiedBill,
} from "@/components/hotel/hotel-bills-utils";
import { billPdfHref, billToWaUrl } from "@/components/hotel/hotel-bills-actions";
import {
  IconEye,
  IconFilePdf,
  IconFood,
  IconPrinter,
  IconReceipt,
  IconSend,
  IconTag,
} from "@/components/hotel/HotelOwnerBillsIcons";
import { IconWhatsApp } from "@/components/hotel/HotelOwnerGuestIcons";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

function payPillTone(bill: UnifiedBill) {
  if (!bill.settled) return "warn" as const;
  if (bill.paymentKey === "split") return "info" as const;
  return "ok" as const;
}

export function HotelOwnerBillCard({
  slug,
  hotelName,
  bill,
  onPreview,
  onPrint,
  onSend,
}: {
  slug: string;
  hotelName: string;
  bill: UnifiedBill;
  onPreview: (bill: UnifiedBill) => void;
  onPrint: (bill: UnifiedBill) => void;
  onSend: (bill: UnifiedBill) => void;
}) {
  const paidPct = billPaidPercent(bill);
  const isOpen = bill.kind === "open";
  const pdfUrl = billPdfHref(slug, bill);
  const waUrl = billToWaUrl(hotelName, bill);

  return (
    <article className={`ho-bills-card ${isOpen ? "is-open" : ""} p-5 pl-6`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f1f3fa] text-[#334155]">
              <IconReceipt className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold tracking-tight text-[#13162b]">
              {bill.roomLabel}
            </span>
            <span className="rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
              {bill.roomType}
            </span>
            {bill.billId ? (
              <span className="rounded-md border border-[#e2e8f0] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#334155]">
                {bill.billId}
              </span>
            ) : (
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                Live folio
              </span>
            )}
            <HoPill tone={payPillTone(bill)}>
              {isOpen ? "Balance due" : bill.settledToday ? "Settled today" : "Paid"}
            </HoPill>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="font-semibold text-[#1e293b]">{bill.guestName}</span>
            {bill.guestPhone ? (
              <span className="text-xs font-medium text-[#64748b] tabular-nums">{bill.guestPhone}</span>
            ) : null}
            <span className="text-xs text-[#8b93a7]">
              {bill.nights} night{bill.nights === 1 ? "" : "s"}
              {isOpen && bill.checkInAt
                ? ` · In ${formatBillShortDate(bill.checkInAt)}${bill.checkOutAt ? ` → ${formatBillShortDate(bill.checkOutAt)}` : ""}`
                : bill.settledAt
                  ? ` · ${formatBillDateTime(bill.settledAt)}`
                  : ""}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {bill.roomCharge > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4f6fb] px-2.5 py-1 text-[11px] font-semibold text-[#334155]">
                Room {formatBillInr(bill.roomCharge)}
              </span>
            ) : null}
            {bill.roomServiceTotal > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-800">
                <IconFood className="h-3 w-3" />
                Food {formatBillInr(bill.roomServiceTotal)}
              </span>
            ) : null}
            {bill.extrasTotal > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800">
                Extras {formatBillInr(bill.extrasTotal)}
              </span>
            ) : null}
            {bill.tax > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                GST {bill.taxPercent}% · {formatBillInr(bill.tax)}
              </span>
            ) : null}
            {bill.discount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                <IconTag className="h-3 w-3" />
                -{formatBillInr(bill.discount)}
              </span>
            ) : null}
            {bill.settled ? (
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                {formatMethodText(bill)}
              </span>
            ) : null}
          </div>

          {isOpen ? (
            <div className="max-w-md space-y-1 pt-1">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-[#64748b]">
                  Advance paid {formatBillInr(bill.advance)} of {formatBillInr(bill.grandTotal)}
                </span>
                <span className="tabular-nums text-[#334155]">{paidPct}%</span>
              </div>
              <progress className="ho-bills-progress" value={paidPct} max={100} />
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col gap-3 lg:items-end">
          <div className="lg:text-right">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8b93a7]">
              {isOpen ? "Balance due" : "Total paid"}
            </p>
            <p
              className={`mt-0.5 text-2xl font-bold tracking-tight tabular-nums ${
                isOpen ? "text-[#b45309]" : "text-[#13162b]"
              }`}
            >
              {formatBillInr(isOpen ? bill.remaining : bill.grandTotal)}
            </p>
            {isOpen && bill.grandTotal !== bill.remaining ? (
              <p className="text-[11px] font-medium text-[#64748b] tabular-nums">
                Total bill {formatBillInr(bill.grandTotal)}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
            <button
              type="button"
              onClick={() => onPreview(bill)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#1e293b] transition hover:border-[#c7d2fe] hover:bg-[#f8f7ff]"
            >
              <IconEye className="h-3.5 w-3.5" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => onPrint(bill)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#475569] transition hover:bg-[#f8fafc]"
            >
              <IconPrinter className="h-3.5 w-3.5" />
              Print
            </button>
            <a
              href={pdfUrl}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#475569] transition hover:bg-[#f8fafc]"
            >
              <IconFilePdf className="h-3.5 w-3.5" />
              PDF
            </a>
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-3 text-xs font-semibold text-[#166534] transition hover:bg-[#dcfce7]"
            >
              <IconWhatsApp className="h-3.5 w-3.5" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onSend(bill)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-3.5 text-xs font-semibold text-white shadow-[0_8px_18px_rgba(109,94,252,0.26)] transition hover:opacity-95"
            >
              <IconSend className="h-3.5 w-3.5" />
              Send bill
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
