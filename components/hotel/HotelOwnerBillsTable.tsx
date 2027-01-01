"use client";

import {
  formatBillDateTime,
  formatBillInr,
  formatBillShortDate,
  formatMethodText,
  type UnifiedBill,
} from "@/components/hotel/hotel-bills-utils";
import { billPdfHref } from "@/components/hotel/hotel-bills-actions";
import {
  IconEye,
  IconFilePdf,
  IconPrinter,
  IconSend,
} from "@/components/hotel/HotelOwnerBillsIcons";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

export function HotelOwnerBillsTable({
  slug,
  bills,
  onPreview,
  onPrint,
  onSend,
}: {
  slug: string;
  bills: UnifiedBill[];
  onPreview: (bill: UnifiedBill) => void;
  onPrint: (bill: UnifiedBill) => void;
  onSend: (bill: UnifiedBill) => void;
}) {
  return (
    <div className="ho-bills-table-wrap">
      <table className="ho-bills-table w-full min-w-[820px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[#e7ebf4]">
            <th className="px-4 py-3">Bill / Room</th>
            <th className="px-4 py-3">Guest</th>
            <th className="px-4 py-3">Date / Stay</th>
            <th className="px-4 py-3 text-right">Breakdown</th>
            <th className="px-4 py-3">Mode</th>
            <th className="px-4 py-3 text-right">Amount</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef1f7]">
          {bills.map((bill) => {
            const isOpen = bill.kind === "open";
            return (
              <tr key={bill.uid} className="transition">
                <td className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => onPreview(bill)}
                    className="text-left group"
                  >
                    <p className="font-bold text-[#13162b] group-hover:text-[#4f46e5]">
                      {bill.roomLabel}
                      <span className="ml-1.5 text-xs font-medium text-[#8b93a7]">{bill.roomType}</span>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#64748b]">
                      {bill.billId || "LIVE FOLIO"}
                    </p>
                  </button>
                </td>
                <td className="px-4 py-3.5">
                  <p className="font-semibold text-[#1e293b]">{bill.guestName}</p>
                  <p className="text-[11px] tabular-nums text-[#8b93a7]">{bill.guestPhone || "—"}</p>
                </td>
                <td className="px-4 py-3.5 text-xs text-[#64748b]">
                  <p className="font-medium text-[#334155]">
                    {isOpen ? `In ${formatBillShortDate(bill.checkInAt)}` : formatBillDateTime(bill.settledAt)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#8b93a7]">
                    {bill.nights} night{bill.nights === 1 ? "" : "s"}
                  </p>
                </td>
                <td className="px-4 py-3.5 text-right text-[11px] tabular-nums text-[#64748b]">
                  <p>
                    Rm {formatBillInr(bill.roomCharge)}
                    {bill.roomServiceTotal > 0 ? ` · Fd ${formatBillInr(bill.roomServiceTotal)}` : ""}
                  </p>
                  <p className="mt-0.5">
                    GST {formatBillInr(bill.tax)}
                    {bill.discount > 0 ? ` · Disc -${formatBillInr(bill.discount)}` : ""}
                  </p>
                </td>
                <td className="px-4 py-3.5">
                  <HoPill tone={!bill.settled ? "warn" : bill.paymentKey === "split" ? "info" : "ok"}>
                    {isOpen ? "Open" : formatMethodText(bill)}
                  </HoPill>
                </td>
                <td className="px-4 py-3.5 text-right tabular-nums">
                  <p className={`font-bold ${isOpen ? "text-[#b45309]" : "text-[#13162b]"}`}>
                    {formatBillInr(isOpen ? bill.remaining : bill.grandTotal)}
                  </p>
                  {isOpen ? (
                    <p className="text-[11px] text-[#8b93a7]">of {formatBillInr(bill.grandTotal)}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onPreview(bill)}
                      title="Preview invoice"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#334155] transition hover:bg-[#f8f7ff] hover:text-[#4f46e5]"
                    >
                      <IconEye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrint(bill)}
                      title="Print receipt"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#475569] transition hover:bg-[#f8fafc]"
                    >
                      <IconPrinter className="h-3.5 w-3.5" />
                    </button>
                    <a
                      href={billPdfHref(slug, bill)}
                      title="Download PDF"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#475569] transition hover:bg-[#f8fafc]"
                    >
                      <IconFilePdf className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onSend(bill)}
                      title="Send via WhatsApp / Email"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] text-white transition hover:opacity-95"
                    >
                      <IconSend className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
