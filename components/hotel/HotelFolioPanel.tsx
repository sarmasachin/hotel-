"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { StayFolioPublic } from "@/lib/hotel-folio";
import { printHotelHtml } from "@/lib/hotel-print";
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
  const [extraLabel, setExtraLabel] = useState("");
  const [extraAmount, setExtraAmount] = useState("");
  const [method, setMethod] = useState<"cash" | "upi" | "card">("upi");

  const load = useCallback(async () => {
    const res = await fetch(
      `/api/front-desk/folio?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(roomToken)}`,
      { cache: "no-store", credentials: "same-origin" },
    );
    const data = await safeReadJson<{
      folio?: FolioPayload;
      stayPhase?: string;
      permissions?: { canEditBill?: boolean; canSettleBill?: boolean };
    }>(res);
    if (!res.ok || !data?.ok || !data.folio) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load folio."));
      return;
    }
    setFolio(data.folio);
    setStayPhase(data.stayPhase || "active");
    setCanEditBill(data.permissions?.canEditBill === true);
    setCanSettleBill(data.permissions?.canSettleBill !== false);
    setRate(String(data.folio.nightlyRate));
    setAdvance(String(data.folio.advance));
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
        permissions?: { canEditBill?: boolean; canSettleBill?: boolean };
      }>(response);
      if (!response.ok || !data?.ok || !data.folio) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update folio."));
        return;
      }
      setFolio(data.folio);
      if (data.stayPhase) setStayPhase(data.stayPhase);
      if (data.permissions) {
        setCanEditBill(data.permissions.canEditBill === true);
        setCanSettleBill(data.permissions.canSettleBill !== false);
      }
      setRate(String(data.folio.nightlyRate));
      setAdvance(String(data.folio.advance));
      if (data.action === "settle") setNotice(`Settled ${data.folio.billId}.`);
      else if (data.action === "add_extra") setNotice("Extra added.");
      else if (data.action === "set_advance") setNotice("Advance saved.");
      else if (data.action === "set_rate") setNotice("Nightly rate saved.");
      else setNotice("Folio updated.");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  function printBill() {
    if (!folio) return;
    const rows = folio.lines
      .map(
        (line) =>
          `<tr><td>${escapeHtml(line.label)}</td><td style="text-align:right">${escapeHtml(
            formatHotelRupee(line.amount),
          )}</td></tr>`,
      )
      .join("");
    const status = folio.settled
      ? folio.billId
        ? `Bill ${escapeHtml(folio.billId)}`
        : "Settled"
      : stayPhase !== "active"
        ? "Closed"
        : folio.billId
          ? `Bill ${escapeHtml(folio.billId)}`
          : "Draft folio";
    const html = `<!doctype html><html><head><title>${escapeHtml(folio.billId || "Folio")} · ${escapeHtml(
      roomLabel,
    )}</title>
      <style>
        body{font-family:Georgia,serif;padding:24px;color:#111}
        h1{font-size:22px;margin:0 0 8px}
        table{width:100%;border-collapse:collapse;margin-top:16px}
        td{padding:8px 0;border-bottom:1px solid #ddd;font-size:14px}
        .meta{color:#555;font-size:13px;line-height:1.5}
        .tot{font-size:16px;font-weight:700;margin-top:12px}
      </style></head><body>
      <h1>${escapeHtml(folio.roomLabel)} stay bill</h1>
      <div class="meta">
        Guest ${escapeHtml(folio.guestNameMasked)} · ${escapeHtml(folio.guestEmailMasked)}<br/>
        Stay ${escapeHtml(folio.stayId)} · ${folio.nights} night(s)<br/>
        ${status}
        ${folio.settledMethod ? ` · Paid ${escapeHtml(folio.settledMethod)}` : ""}
      </div>
      <table>${rows}</table>
      <p class="tot">Subtotal ${escapeHtml(formatHotelRupee(folio.subtotal))}</p>
      <p class="tot">Tax ${folio.taxPercent}% ${escapeHtml(formatHotelRupee(folio.tax))}</p>
      <p class="tot">Grand total ${escapeHtml(folio.grandTotalLabel)}</p>
      <p class="tot">Advance ${escapeHtml(folio.advanceLabel)} · Remaining ${escapeHtml(folio.remainingLabel)}</p>
      </body></html>`;
    if (!printHotelHtml(html)) setError("Could not open the bill print view.");
    else setError("");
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

  return (
    <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold tracking-tight">Stay folio / bill</p>
          <p className="mt-1 text-xs text-neutral-600">
            {folio.nights} night(s) · GST {folio.taxPercent}% ·{" "}
            {folio.settled
              ? folio.settledMethod
                ? `Settled ${folio.settledMethod}`
                : "Settled"
              : locked
                ? "Closed"
                : "Open"}
            {folio.billId ? ` · ${folio.billId}` : ""}
            {!canEditBill ? " · view / settle only" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={printBill}
            className="h-9 rounded-full border border-neutral-300 bg-white px-3 text-xs font-semibold"
          >
            Print bill
          </button>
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
          <li key={`${line.kind}-${line.id}`} className="flex justify-between gap-3">
            <span className="text-neutral-700">{line.label}</span>
            <span className="font-semibold">{formatHotelRupee(line.amount)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 space-y-1 border-t border-neutral-200 pt-3 text-sm">
        <p className="flex justify-between"><span>Subtotal</span><span>{formatHotelRupee(folio.subtotal)}</span></p>
        <p className="flex justify-between"><span>Tax</span><span>{formatHotelRupee(folio.tax)}</span></p>
        <p className="flex justify-between font-semibold"><span>Grand total</span><span>{folio.grandTotalLabel}</span></p>
        <p className="flex justify-between"><span>Advance</span><span>{folio.advanceLabel}</span></p>
        <p className="flex justify-between font-semibold"><span>Remaining</span><span>{folio.remainingLabel}</span></p>
      </div>

      {showEdit ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-neutral-700">
            Nightly rate
            <div className="mt-1 flex gap-2">
              <input
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                inputMode="numeric"
                className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void post({ action: "set_rate", nightlyRate: Number(rate) })}
                className="h-10 shrink-0 rounded-full bg-neutral-900 px-3 text-xs font-semibold text-white disabled:opacity-60"
              >
                Save
              </button>
            </div>
          </label>
          <label className="block text-xs font-medium text-neutral-700">
            Advance paid
            <div className="mt-1 flex gap-2">
              <input
                value={advance}
                onChange={(e) => setAdvance(e.target.value)}
                inputMode="numeric"
                className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void post({ action: "set_advance", advance: Number(advance) })}
                className="h-10 shrink-0 rounded-full bg-neutral-900 px-3 text-xs font-semibold text-white disabled:opacity-60"
              >
                Save
              </button>
            </div>
          </label>
          <label className="block text-xs font-medium text-neutral-700 sm:col-span-2">
            Add extra (late checkout, laundry…)
            <div className="mt-1 flex flex-wrap gap-2">
              <input
                value={extraLabel}
                onChange={(e) => setExtraLabel(e.target.value)}
                placeholder="Label"
                className="h-10 min-w-[8rem] flex-1 rounded-xl border border-neutral-300 bg-white px-3 text-sm"
              />
              <input
                value={extraAmount}
                onChange={(e) => setExtraAmount(e.target.value)}
                placeholder="₹"
                inputMode="numeric"
                className="h-10 w-24 rounded-xl border border-neutral-300 bg-white px-3 text-sm"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const label = extraLabel;
                  const amount = Number(extraAmount);
                  setExtraLabel("");
                  setExtraAmount("");
                  void post({ action: "add_extra", label, amount });
                }}
                className="h-10 rounded-full bg-neutral-900 px-4 text-xs font-semibold text-white disabled:opacity-60"
              >
                Add
              </button>
            </div>
          </label>
          {folio.lines
            .filter((line) => line.kind === "extra")
            .map((line) => (
              <div
                key={line.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs sm:col-span-2"
              >
                <span>
                  {line.label} · {formatHotelRupee(line.amount)}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void post({ action: "remove_extra", extraId: line.id })}
                  className="font-semibold text-red-700 disabled:opacity-60"
                >
                  Remove
                </button>
              </div>
            ))}
        </div>
      ) : null}

      {showSettle ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-neutral-700">
            Settle method
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as "cash" | "upi" | "card")}
              className="mt-1 h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!window.confirm(`Settle bill for ${roomLabel}? Remaining ${folio.remainingLabel}.`)) return;
                void post({ action: "settle", method });
              }}
              className="h-10 w-full rounded-full bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              Settle bill
            </button>
          </div>
        </div>
      ) : null}

      {!locked && !canEditBill ? (
        <p className="mt-3 text-xs text-neutral-500">
          Front desk can settle payment. Rate / advance / extras — owner only.
        </p>
      ) : null}

      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-emerald-800">{notice}</p> : null}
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

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
