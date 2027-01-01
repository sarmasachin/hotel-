"use client";

import { useEffect, useState } from "react";
import {
  billPaidPercent,
  formatBillDateTime,
  formatBillInr,
  formatMethodText,
  type UnifiedBill,
} from "@/components/hotel/hotel-bills-utils";
import { billPdfHref, billToWaUrl } from "@/components/hotel/hotel-bills-actions";
import { buildBillWhatsAppText } from "@/lib/hotel-whatsapp";
import {
  IconArrowUpRight,
  IconFilePdf,
  IconPrinter,
  IconSend,
} from "@/components/hotel/HotelOwnerBillsIcons";
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconMail,
  IconPhone,
  IconWhatsApp,
} from "@/components/hotel/HotelOwnerGuestIcons";

function monogram(name: string) {
  const words = (name || "H").replace(/[^A-Za-z0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || "HR").slice(0, 2).toUpperCase();
}

export function HotelOwnerBillDrawer({
  slug,
  hotelName,
  bill,
  onClose,
  onPrint,
  onSend,
  onOpenStays,
  onCopy,
}: {
  slug: string;
  hotelName: string;
  bill: UnifiedBill;
  onClose: () => void;
  onPrint: (bill: UnifiedBill) => void;
  onSend: (bill: UnifiedBill) => void;
  onOpenStays: () => void;
  onCopy: (value: string, label: string) => void;
}) {
  const [copiedId, setCopiedId] = useState("");
  const isOpen = bill.kind === "open";
  const paidPct = billPaidPercent(bill);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copyLocal = (val: string, label: string, id: string) => {
    onCopy(val, label);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? "" : prev)), 1500);
  };

  const roomLines = bill.lines.filter((l) => l.kind === "room");
  const foodLines = bill.lines.filter((l) => l.kind === "room_service");
  const extraLines = bill.lines.filter((l) => l.kind === "extra");
  const summaryText = buildBillWhatsAppText({
    hotelName,
    roomLabel: bill.roomLabel,
    guestName: bill.guestName,
    billId: bill.billId,
    nights: bill.nights,
    subtotal: bill.subtotal,
    discount: bill.discount,
    taxPercent: bill.taxPercent,
    tax: bill.tax,
    grandTotal: bill.grandTotal,
    advance: bill.advance,
    remaining: bill.remaining,
    settled: bill.settled,
    settledMethod: formatMethodText(bill),
    lines: bill.lines,
  });

  const sections = [
    { key: "room", title: "Room charges", total: bill.roomCharge, lines: roomLines },
    { key: "food", title: "Room service & food", total: bill.roomServiceTotal, lines: foodLines },
    { key: "extra", title: "Extras & add-ons", total: bill.extrasTotal, lines: extraLines },
  ].filter((sec) => sec.lines.length > 0 || sec.total > 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Invoice ${bill.billId || bill.roomLabel}`}>
      <div className="absolute inset-0 bg-[#0f172a]/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden />

      <aside className="ho-bills-drawer-panel relative z-10 flex h-full w-full max-w-xl flex-col bg-[#f8fafc] shadow-[-24px_0_64px_rgba(15,23,42,0.28)]">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0f1224] via-[#1c2142] to-[#31226b] px-6 pb-6 pt-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-sm font-bold tracking-wide text-white">
                {monogram(hotelName)}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-200/90">
                  {bill.billId ? `Tax Invoice · ${bill.billId}` : "Live Stay Folio"}
                </p>
                <h3 className="truncate text-lg font-bold tracking-tight">
                  {bill.roomLabel} · {bill.roomType}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice drawer"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
            >
              <IconClose className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300/80">
                {isOpen ? "Balance due" : "Grand total paid"}
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-white">
                {formatBillInr(isOpen ? bill.remaining : bill.grandTotal)}
              </p>
              {isOpen ? (
                <p className="mt-0.5 text-xs text-slate-300">
                  Total bill {formatBillInr(bill.grandTotal)} · Advance {formatBillInr(bill.advance)}
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-emerald-200">
                  {formatMethodText(bill)} · {formatBillDateTime(bill.settledAt)}
                </p>
              )}
            </div>
            <span className={`ho-bills-seal ${isOpen ? "is-open" : ""}`}>
              {isOpen ? "Balance due" : "Paid in full"}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          <div className="rounded-2xl border border-[#e7ebf4] bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">Billed to</p>
                <p className="mt-1 text-base font-bold text-[#13162b]">{bill.guestName}</p>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#64748b]">
                  {bill.guestPhone ? <span className="tabular-nums">{bill.guestPhone}</span> : null}
                  {bill.guestEmail ? <span>{bill.guestEmail}</span> : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bill.guestPhone ? (
                  <>
                    <a
                      href={`tel:${bill.guestPhone}`}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
                    >
                      <IconPhone className="h-3.5 w-3.5" />
                      Call
                    </a>
                    <button
                      type="button"
                      onClick={() => copyLocal(bill.guestPhone, "Mobile copied", "phone")}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
                    >
                      {copiedId === "phone" ? <IconCheck className="h-3.5 w-3.5 text-emerald-600" /> : <IconCopy className="h-3.5 w-3.5" />}
                      {copiedId === "phone" ? "Copied" : "Copy"}
                    </button>
                  </>
                ) : null}
                {bill.guestEmail ? (
                  <button
                    type="button"
                    onClick={() => copyLocal(bill.guestEmail, "Email copied", "email")}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
                  >
                    {copiedId === "email" ? <IconCheck className="h-3.5 w-3.5 text-emerald-600" /> : <IconMail className="h-3.5 w-3.5" />}
                    {copiedId === "email" ? "Copied" : "Email"}
                  </button>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-[#eef1f7] pt-3 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">Check-in</p>
                <p className="mt-0.5 font-semibold text-[#334155]">{formatBillDateTime(bill.checkInAt)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">Check-out</p>
                <p className="mt-0.5 font-semibold text-[#334155]">{formatBillDateTime(bill.checkOutAt)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">Duration</p>
                <p className="mt-0.5 font-semibold text-[#334155]">{bill.nights} night{bill.nights === 1 ? "" : "s"}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e7ebf4] bg-white p-4 shadow-sm space-y-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">Itemized folio</p>
            {sections.length === 0 ? (
              <p className="text-xs text-[#8b93a7]">No line items recorded yet.</p>
            ) : (
              sections.map((sec) => (
                <div key={sec.key} className="space-y-2">
                  <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-1">
                    <span className="text-xs font-bold text-[#334155]">{sec.title}</span>
                    <span className="text-xs font-bold tabular-nums text-[#334155]">{formatBillInr(sec.total)}</span>
                  </div>
                  <ul className="space-y-1.5">
                    {sec.lines.map((line, i) => (
                      <li key={`${line.id || sec.key}-${i}`} className="flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-medium text-[#1e293b]">{line.label}</p>
                          <p className="text-[11px] tabular-nums text-[#94a3b8]">
                            {line.qty} × {formatBillInr(line.unit)}
                          </p>
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums text-[#13162b]">
                          {formatBillInr(line.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl border border-[#e7ebf4] bg-white p-4 shadow-sm space-y-2 text-xs">
            <div className="flex justify-between text-[#475569]">
              <span>Subtotal</span>
              <span className="font-semibold tabular-nums">{formatBillInr(bill.subtotal)}</span>
            </div>
            {bill.discount > 0 ? (
              <div className="flex justify-between text-emerald-700">
                <span>Discount{bill.discountReason ? ` (${bill.discountReason})` : ""}</span>
                <span className="font-semibold tabular-nums">-{formatBillInr(bill.discount)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-[#475569]">
              <span>Taxable value</span>
              <span className="font-semibold tabular-nums">{formatBillInr(bill.taxableSubtotal || Math.max(0, bill.subtotal - bill.discount))}</span>
            </div>
            <div className="flex justify-between text-[#475569]">
              <span>GST ({bill.taxPercent}%)</span>
              <span className="font-semibold tabular-nums">{formatBillInr(bill.tax)}</span>
            </div>
            <div className="flex justify-between border-t border-[#eef1f7] pt-2.5 text-sm font-bold text-[#13162b]">
              <span>Grand total</span>
              <span className="tabular-nums">{formatBillInr(bill.grandTotal)}</span>
            </div>
            <div className="flex justify-between text-[#475569]">
              <span>Advance paid</span>
              <span className="font-semibold tabular-nums">{formatBillInr(bill.advance)}</span>
            </div>
            {isOpen ? (
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between font-bold text-amber-700">
                  <span>Balance due</span>
                  <span className="tabular-nums">{formatBillInr(bill.remaining)}</span>
                </div>
                <progress className="ho-bills-progress" value={paidPct} max={100} />
              </div>
            ) : bill.splitPayments.length > 0 ? (
              <div className="mt-2 rounded-xl border border-[#eef1f7] bg-[#f8fafc] p-3 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Payment breakdown</p>
                {bill.splitPayments.map((p, idx) => (
                  <div key={`${p.method}-${idx}`} className="flex justify-between text-xs font-semibold text-[#1e293b]">
                    <span>{p.method.toUpperCase()}</span>
                    <span className="tabular-nums">{formatBillInr(p.amount)}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="border-t border-[#e2e8f0] bg-white px-5 py-4 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSend(bill)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-xs font-bold text-white shadow-[0_8px_18px_rgba(109,94,252,0.28)] transition hover:opacity-95"
            >
              <IconSend className="h-4 w-4" />
              Send Email + PDF
            </button>
            <a
              href={billToWaUrl(hotelName, bill)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#86efac] bg-[#f0fdf4] px-4 text-xs font-bold text-[#166534] transition hover:bg-[#dcfce7]"
            >
              <IconWhatsApp className="h-4 w-4" />
              WhatsApp bill
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPrint(bill)}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              <IconPrinter className="h-3.5 w-3.5" />
              Print
            </button>
            <a
              href={billPdfHref(slug, bill)}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              <IconFilePdf className="h-3.5 w-3.5" />
              PDF
            </a>
            <button
              type="button"
              onClick={() => copyLocal(summaryText, "Bill summary copied", "summary")}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              {copiedId === "summary" ? <IconCheck className="h-3.5 w-3.5 text-emerald-600" /> : <IconCopy className="h-3.5 w-3.5" />}
              {copiedId === "summary" ? "Copied" : "Copy"}
            </button>
            {isOpen ? (
              <button
                type="button"
                onClick={onOpenStays}
                className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                Settle in Stays
                <IconArrowUpRight className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </aside>
    </div>
  );
}
