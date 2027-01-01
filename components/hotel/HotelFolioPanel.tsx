"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { StayFolioPublic } from "@/lib/hotel-folio";
import { printStayBill } from "@/lib/hotel-folio-print";
import { billWhatsAppUrl } from "@/lib/hotel-whatsapp";
import { HotelFolioSettleForm } from "@/components/hotel/HotelFolioSettleForm";
import { HotelSendBillModal } from "@/components/hotel/HotelSendBillModal";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type FolioPayload = StayFolioPublic;

export function HotelFolioPanel({
  slug,
  roomToken,
  roomLabel,
  busyParent,
  onClose,
}: {
  slug: string;
  roomToken: string;
  roomLabel: string;
  busyParent?: boolean;
  onClose: () => void;
}) {
  const [folio, setFolio] = useState<FolioPayload | null>(null);
  const [stayPhase, setStayPhase] = useState<string>("active");
  const [canEditBill, setCanEditBill] = useState(false);
  const [canSettleBill, setCanSettleBill] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState("");
  const [advance, setAdvance] = useState("");
  const [discount, setDiscount] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [extraLabel, setExtraLabel] = useState("");
  const [extraAmount, setExtraAmount] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const [sendOpen, setSendOpen] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(
      `/api/front-desk/folio?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(roomToken)}`,
      { cache: "no-store", credentials: "same-origin" },
    );
    const data = await safeReadJson<{
      folio?: FolioPayload;
      stayPhase?: string;
      whatsappUrl?: string;
      permissions?: { canEditBill?: boolean; canSettleBill?: boolean };
    }>(res);
    if (!res.ok || !data?.ok || !data.folio) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load folio."));
      return;
    }
    setFolio(data.folio);
    if (data.whatsappUrl) setWhatsappUrl(data.whatsappUrl);
    setStayPhase(data.stayPhase || "active");
    setCanEditBill(data.permissions?.canEditBill === true);
    setCanSettleBill(data.permissions?.canSettleBill !== false);
    setRate(String(data.folio.nightlyRate));
    setAdvance(String(data.folio.advance));
    setDiscount(String(data.folio.discount || 0));
    setDiscountReason(data.folio.discountReason || "");
    setError("");
  }, [slug, roomToken]);

  useEffect(() => startClientPoll(load), [load]);

  async function post(body: Record<string, unknown>) {
    if (busy || busyParent) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/front-desk/folio", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, token: roomToken, ...body }),
      });
      const data = await safeReadJson<{
        folio?: FolioPayload;
        stayPhase?: string;
        action?: string;
        whatsappUrl?: string;
        permissions?: { canEditBill?: boolean; canSettleBill?: boolean };
      }>(response);
      if (!response.ok || !data?.ok || !data.folio) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update folio."));
        return;
      }
      setFolio(data.folio);
      if (data.whatsappUrl) setWhatsappUrl(data.whatsappUrl);
      if (data.stayPhase) setStayPhase(data.stayPhase);
      if (data.permissions) {
        setCanEditBill(data.permissions.canEditBill === true);
        setCanSettleBill(data.permissions.canSettleBill !== false);
      }
      setRate(String(data.folio.nightlyRate));
      setAdvance(String(data.folio.advance));
      setDiscount(String(data.folio.discount || 0));
      setDiscountReason(data.folio.discountReason || "");
      if (data.action === "settle") setNotice(`Settled ${data.folio.billId}.`);
      else if (data.action === "add_extra") setNotice("Extra added.");
      else if (data.action === "set_advance") setNotice("Advance saved.");
      else if (data.action === "set_discount") setNotice("Discount saved.");
      else if (data.action === "set_rate") setNotice("Nightly rate saved.");
      else setNotice("Folio updated.");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  if (!folio) {
    return (
      <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-4">
        <p className="text-sm text-neutral-600">{error || "Loading folio…"}</p>
        <button type="button" onClick={onClose} className="mt-3 h-9 rounded-full border border-neutral-300 px-3 text-xs font-semibold">
          Close
        </button>
      </div>
    );
  }

  const locked = folio.settled || stayPhase !== "active";
  const showEdit = !locked && canEditBill;
  const showSettle = !locked && canSettleBill;
  const splitLabel =
    Array.isArray(folio.splitPayments) && folio.splitPayments.length > 0
      ? `Split (${folio.splitPayments.map((p) => `${p.method.toUpperCase()} ${formatHotelRupee(p.amount)}`).join(" + ")})`
      : folio.settledMethod || "";

  return (
    <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold tracking-tight">Stay folio / bill</p>
          <p className="mt-1 text-xs text-neutral-600">
            {folio.nights} night(s) · GST {folio.taxPercent}% ·{" "}
            {folio.settled ? (splitLabel ? `Settled ${splitLabel}` : "Settled") : locked ? "Closed" : "Open"}
            {folio.billId ? ` · ${folio.billId}` : ""}
            {!canEditBill ? " · view / settle only" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (!printStayBill(folio, roomLabel, stayPhase)) setError("Could not open the bill print view.");
              else setError("");
            }}
            className="h-9 rounded-full border border-neutral-300 bg-white px-3 text-xs font-semibold"
          >
            Print bill
          </button>
          <button
            type="button"
            onClick={() => setSendOpen(true)}
            className="inline-flex h-9 items-center rounded-full bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-3.5 text-xs font-semibold text-white shadow-[0_6px_14px_rgba(109,94,252,0.22)] transition hover:opacity-95"
          >
            Send bill
          </button>
          <a
            href={
              whatsappUrl ||
              billWhatsAppUrl({
                roomLabel: folio.roomLabel,
                guestName: folio.guestNameMasked,
                billId: folio.billId,
                nights: folio.nights,
                subtotal: folio.subtotal,
                discount: folio.discount,
                taxPercent: folio.taxPercent,
                tax: folio.tax,
                grandTotal: folio.grandTotal,
                advance: folio.advance,
                remaining: folio.remaining,
                settled: folio.settled,
                settledMethod: splitLabel,
                lines: folio.lines,
              })
            }
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800"
          >
            WhatsApp
          </a>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-full border border-neutral-300 bg-white px-3 text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>

      <ul className="mt-3 space-y-2 text-sm">
        {folio.lines.map((line) => (
          <li key={`${line.kind}-${line.id}`} className="flex items-start justify-between gap-3">
            <span className="min-w-0 text-neutral-700">
              <span
                className={`mr-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider align-middle ${
                  line.kind === "room"
                    ? "bg-indigo-50 text-indigo-700"
                    : line.kind === "room_service"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                }`}
              >
                {line.kind === "room" ? "Room" : line.kind === "room_service" ? "Food" : "Extra"}
              </span>
              {line.label}
            </span>
            <span className="shrink-0 font-semibold">{formatHotelRupee(line.amount)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 space-y-1 border-t border-neutral-200 pt-3 text-sm">
        <p className="flex justify-between"><span>Subtotal</span><span>{formatHotelRupee(folio.subtotal)}</span></p>
        {folio.discount > 0 ? (
          <p className="flex justify-between text-emerald-800">
            <span>Discount{folio.discountReason ? ` (${folio.discountReason})` : ""}</span>
            <span>-{formatHotelRupee(folio.discount)}</span>
          </p>
        ) : null}
        <p className="flex justify-between"><span>GST ({folio.taxPercent}%)</span><span>{formatHotelRupee(folio.tax)}</span></p>
        <p className="flex justify-between font-semibold"><span>Grand total</span><span>{folio.grandTotalLabel}</span></p>
        <p className="flex justify-between"><span>Advance</span><span>{folio.advanceLabel}</span></p>
        <p className="flex justify-between font-semibold"><span>Remaining</span><span>{folio.remainingLabel}</span></p>
      </div>

      {showEdit ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-neutral-700">
            Nightly rate
            <div className="mt-1 flex gap-2">
              <input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="numeric" className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm" />
              <button type="button" disabled={busy} onClick={() => void post({ action: "set_rate", nightlyRate: Number(rate) })} className="h-10 shrink-0 rounded-full bg-neutral-900 px-3 text-xs font-semibold text-white disabled:opacity-60">
                Save
              </button>
            </div>
          </label>
          <label className="block text-xs font-medium text-neutral-700">
            Advance paid
            <div className="mt-1 flex gap-2">
              <input value={advance} onChange={(e) => setAdvance(e.target.value)} inputMode="numeric" className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm" />
              <button type="button" disabled={busy} onClick={() => void post({ action: "set_advance", advance: Number(advance) })} className="h-10 shrink-0 rounded-full bg-neutral-900 px-3 text-xs font-semibold text-white disabled:opacity-60">
                Save
              </button>
            </div>
          </label>
          <label className="block text-xs font-medium text-neutral-700 sm:col-span-2">
            Discount &amp; reason
            <div className="mt-1 flex flex-wrap gap-2">
              <input value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="₹" inputMode="numeric" className="h-10 w-24 rounded-xl border border-neutral-300 bg-white px-3 text-sm" />
              <input value={discountReason} onChange={(e) => setDiscountReason(e.target.value)} maxLength={80} placeholder="e.g. Repeat guest, corporate offer" className="h-10 min-w-[10rem] flex-1 rounded-xl border border-neutral-300 bg-white px-3 text-sm" />
              <button type="button" disabled={busy} onClick={() => void post({ action: "set_discount", discount: Number(discount || 0), discountReason })} className="h-10 rounded-full bg-neutral-900 px-4 text-xs font-semibold text-white disabled:opacity-60">
                Save discount
              </button>
            </div>
          </label>
          <div className="block text-xs font-medium text-neutral-700 sm:col-span-2">
            <p>Add extra charge (tap a preset or type your own, then enter ₹ price)</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {["Extra bed", "Laundry", "Airport pickup", "Early check-in", "Late check-out", "Minibar / Water"].map((preset) => {
                const selected = extraLabel.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setExtraLabel(preset);
                      setError("");
                    }}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      selected
                        ? "border-[#6d5efc] bg-[#f3efff] text-[#4f46e5]"
                        : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100"
                    }`}
                  >
                    + {preset}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <input value={extraLabel} onChange={(e) => setExtraLabel(e.target.value)} placeholder="Charge name (e.g. Laundry)" className="h-10 min-w-[8rem] flex-1 rounded-xl border border-neutral-300 bg-white px-3 text-sm" />
              <input value={extraAmount} onChange={(e) => setExtraAmount(e.target.value)} placeholder="₹ Amount" inputMode="numeric" className="h-10 w-28 rounded-xl border border-neutral-300 bg-white px-3 text-sm" />
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const label = extraLabel.trim();
                  const amount = Number(extraAmount);
                  if (label.length < 2) {
                    setError("Enter a short label for the extra charge (or tap a preset above).");
                    return;
                  }
                  if (!Number.isFinite(amount) || amount <= 0) {
                    setError("Enter the ₹ amount for this extra charge.");
                    return;
                  }
                  setExtraLabel("");
                  setExtraAmount("");
                  void post({ action: "add_extra", label, amount });
                }}
                className="h-10 rounded-full bg-neutral-900 px-4 text-xs font-semibold text-white disabled:opacity-60"
              >
                Add
              </button>
            </div>
          </div>
          {folio.lines
            .filter((line) => line.kind === "extra")
            .map((line) => (
              <div key={line.id} className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs sm:col-span-2">
                <span>{line.label} · {formatHotelRupee(line.amount)}</span>
                <button type="button" disabled={busy} onClick={() => void post({ action: "remove_extra", extraId: line.id })} className="font-semibold text-red-700 disabled:opacity-60">
                  Remove
                </button>
              </div>
            ))}
        </div>
      ) : null}

      {showSettle ? (
        <HotelFolioSettleForm
          roomLabel={roomLabel}
          remaining={folio.remaining}
          remainingLabel={folio.remainingLabel}
          busy={busy}
          onSettle={(payload) => void post({ action: "settle", ...payload })}
        />
      ) : null}

      {!locked && !canEditBill ? (
        <p className="mt-3 text-xs text-neutral-500">Front desk can settle payment. Rate / advance / discount / extras — owner only.</p>
      ) : null}
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-emerald-800">{notice}</p> : null}
      {sendOpen ? (
        <HotelSendBillModal
          target={{
            slug,
            endpoint: "/api/front-desk/guest-bill",
            billId: folio.billId,
            roomToken,
            roomLabel: folio.roomLabel,
            guestName: folio.guestNameMasked,
            nights: folio.nights,
            subtotal: folio.subtotal,
            discount: folio.discount,
            taxPercent: folio.taxPercent,
            tax: folio.tax,
            grandTotal: folio.grandTotal,
            grandTotalLabel: folio.grandTotalLabel,
            advance: folio.advance,
            remaining: folio.remaining,
            settled: folio.settled,
            settledMethod: splitLabel,
            lines: folio.lines,
            whatsappUrl,
          }}
          onClose={() => setSendOpen(false)}
        />
      ) : null}
    </div>
  );
}

function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
