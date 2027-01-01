"use client";

import { useEffect, useMemo, useState } from "react";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { buildBillWhatsAppText, buildWhatsAppUrl, type WhatsAppBillLine } from "@/lib/hotel-whatsapp";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export type SendBillTarget = {
  slug: string;
  endpoint?: "/api/hotel-owner/bills" | "/api/front-desk/guest-bill";
  billId?: string | null;
  roomToken?: string;
  hotelName?: string;
  roomLabel: string;
  guestName?: string;
  guestPhone?: string;
  guestEmail?: string;
  grandTotalLabel: string;
  nights?: number;
  subtotal?: number;
  discount?: number;
  taxPercent?: number;
  tax?: number;
  grandTotal?: number;
  advance?: number;
  remaining?: number;
  settled?: boolean;
  settledMethod?: string;
  lines?: WhatsAppBillLine[];
  whatsappUrl?: string;
};

export function HotelSendBillModal({
  target,
  onClose,
}: {
  target: SendBillTarget;
  onClose: () => void;
}) {
  const [phone, setPhone] = useState(target.guestPhone || "");
  const [email, setEmail] = useState(target.guestEmail && !target.guestEmail.includes("***") ? target.guestEmail : "");
  const [sending, setSending] = useState(false);
  const [mailMsg, setMailMsg] = useState("");
  const [mailTone, setMailTone] = useState<"ok" | "warn" | "error">("ok");
  const [copied, setCopied] = useState(false);
  const [pdfUrl, setPdfUrl] = useState("");
  const [sharingPdf, setSharingPdf] = useState(false);
  const [waNote, setWaNote] = useState("");

  useEffect(() => {
    let active = true;
    if (!target.billId && !target.roomToken) return;
    void fetch("/api/hotel-owner/bills/share-link", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
      },
      body: JSON.stringify({
        slug: target.slug,
        billId: target.billId || undefined,
        token: target.roomToken || undefined,
      }),
    })
      .then((res) => safeReadJson<{ pdfUrl?: string }>(res))
      .then((data) => {
        if (active && data?.ok && data.pdfUrl) setPdfUrl(data.pdfUrl);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [target.slug, target.billId, target.roomToken]);

  useEffect(() => {
    if (sending) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sending, onClose]);

  const message = useMemo(
    () => buildBillWhatsAppText({
      hotelName: target.hotelName,
      roomLabel: target.roomLabel,
      guestName: target.guestName,
      billId: target.billId,
      nights: target.nights,
      subtotal: target.subtotal,
      discount: target.discount,
      taxPercent: target.taxPercent,
      tax: target.tax,
      grandTotal: typeof target.grandTotal === "number" ? target.grandTotal : 0,
      advance: target.advance,
      remaining: target.remaining,
      settled: target.settled,
      settledMethod: target.settledMethod,
      lines: target.lines,
      pdfUrl: pdfUrl || undefined,
    }),
    [target, pdfUrl],
  );
  const waHref = useMemo(() => {
    if (!phone.trim() && !pdfUrl && target.whatsappUrl) return target.whatsappUrl;
    return buildWhatsAppUrl(phone, message);
  }, [phone, pdfUrl, message, target.whatsappUrl]);

  const pdfHref = useMemo(() => {
    const endpoint = target.endpoint || "/api/hotel-owner/bills";
    const params = new URLSearchParams({ slug: target.slug, format: "pdf" });
    if (endpoint === "/api/front-desk/guest-bill" && target.roomToken) {
      params.set("token", target.roomToken);
    } else if (target.billId) {
      params.set("billId", target.billId);
    } else if (target.roomToken) {
      params.set("token", target.roomToken);
    } else {
      return "";
    }
    return `${endpoint}?${params.toString()}`;
  }, [target.endpoint, target.slug, target.billId, target.roomToken]);

  async function sendEmail() {
    if (sending) return;
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMailTone("error");
      setMailMsg("Please enter a valid Gmail / email address.");
      return;
    }
    setSending(true);
    setMailMsg("");
    try {
      const endpoint = target.endpoint || "/api/hotel-owner/bills";
      const payload =
        endpoint === "/api/front-desk/guest-bill"
          ? { slug: target.slug, token: target.roomToken, action: "send", toEmail: cleanEmail || undefined }
          : { slug: target.slug, billId: target.billId || undefined, token: target.roomToken || undefined, toEmail: cleanEmail || undefined };
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify(payload),
      });
      const data = await safeReadJson<{ mailed?: boolean; emailedTo?: string }>(res);
      if (!res.ok || !data?.ok) {
        setMailTone("error");
        setMailMsg(responseError(res, data, "Couldn't send the bill email right now."));
        return;
      }
      if (data.mailed) {
        setMailTone("ok");
        setMailMsg(`Bill emailed successfully to ${data.emailedTo || cleanEmail || "guest"}!`);
      } else {
        setMailTone("warn");
        setMailMsg("Email SMTP is not configured on this server yet. Use WhatsApp or Copy bill summary.");
      }
    } catch (err) {
      setMailTone("error");
      setMailMsg(friendlyFetchError(err));
    } finally {
      setSending(false);
    }
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function sharePdfOnWhatsApp() {
    if (sharingPdf || !pdfHref) return;
    setSharingPdf(true);
    setWaNote("");
    try {
      const res = await fetch(pdfHref, { cache: "no-store", credentials: "same-origin" });
      if (!res.ok) {
        setWaNote("Could not prepare PDF right now. Try Download PDF.");
        return;
      }
      const blob = await res.blob();
      const safeId = String(target.billId || target.roomLabel || "invoice").replace(/[^\w.-]+/g, "_");
      const filename = `${safeId}-invoice.pdf`;
      const pdfFile = new File([blob], filename, { type: "application/pdf" });
      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
        share?: (data?: ShareData) => Promise<void>;
      };
      if (typeof nav.share === "function" && nav.canShare?.({ files: [pdfFile] })) {
        await nav.share({ files: [pdfFile], title: `${target.roomLabel} Invoice`, text: message });
        setWaNote("PDF share sheet opened — choose WhatsApp to send the PDF directly.");
        return;
      }
      // Desktop fallback: download real PDF + open WhatsApp with itemized summary & signed PDF link
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      window.open(waHref, "_blank", "noopener,noreferrer");
      setWaNote("PDF downloaded & WhatsApp opened! Drop the PDF in chat, or guest can tap the PDF link in the message.");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setWaNote("Could not open share sheet. Use Download PDF or WhatsApp link.");
    } finally {
      setSharingPdf(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#13162b]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-bill-title"
      onClick={(event) => {
        if (!sending && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-[#e8ecf4] bg-white shadow-[0_28px_70px_rgba(19,22,43,0.32)]">
        <div className="relative bg-gradient-to-br from-[#13162b] via-[#1c2142] to-[#342370] px-6 py-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#ddd6fe]">
                  {target.billId ? `Bill ${target.billId}` : "Stay Bill"}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${target.settled ? "bg-emerald-500/20 text-emerald-200" : "bg-amber-400/20 text-amber-200"}`}>
                  {target.settled ? "Paid" : "Open"}
                </span>
              </div>
              <h3 id="send-bill-title" className="mt-2 text-xl font-bold tracking-tight">
                Send bill to guest
              </h3>
              <p className="mt-0.5 text-xs text-slate-300">
                {target.roomLabel} · {target.guestName || "Guest"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">Total</p>
              <p className="text-2xl font-bold tabular-nums">{target.grandTotalLabel}</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-6">
          <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white p-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-bold text-[#13162b]">Send on WhatsApp</p>
                <p className="text-xs text-[#64748b]">Opens WhatsApp with the full itemized bill. Attach the downloaded PDF right in the chat if needed.</p>
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Guest WhatsApp number (e.g. 9876543210)"
                className="h-10 min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-3 text-sm font-medium text-[#13162b] outline-none placeholder:text-[#94a3b8] focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/12"
              />
              {pdfHref ? (
                <button
                  type="button"
                  disabled={sharingPdf}
                  onClick={() => void sharePdfOnWhatsApp()}
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(5,150,105,0.28)] transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {sharingPdf ? "Preparing…" : "Share PDF"}
                </button>
              ) : null}
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-emerald-300 bg-white px-3.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
              >
                WhatsApp →
              </a>
            </div>
            {waNote ? (
              <p className="mt-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-medium text-emerald-800">
                {waNote}
              </p>
            ) : pdfUrl ? (
              <p className="mt-2 text-[11px] font-medium text-emerald-800">
                Signed PDF link ready — included automatically inside the WhatsApp message (valid 7 days).
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-[#f6f4ff] to-white p-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6d5efc] text-white shadow-sm">
                <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-bold text-[#13162b]">Send via Gmail / Email</p>
                <p className="text-xs text-[#64748b]">Sends a formatted invoice with PDF attachment directly to the guest&apos;s inbox.</p>
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (mailMsg) setMailMsg(""); }}
                placeholder={
                  target.guestEmail?.includes("***")
                    ? `Leave blank for ${target.guestEmail} or enter email`
                    : target.roomToken && !target.guestEmail
                      ? "Leave blank for booking email, or enter Gmail"
                      : "guest@gmail.com"
                }
                className="h-10 min-w-0 flex-1 rounded-xl border border-[#dbe2ee] bg-white px-3 text-sm font-medium text-[#13162b] outline-none placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:ring-4 focus:ring-[#6d5efc]/12"
              />
              <button
                type="button"
                disabled={sending}
                onClick={() => void sendEmail()}
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(109,94,252,0.28)] transition hover:opacity-95 disabled:opacity-60"
              >
                {sending ? "Sending…" : "Send email"}
              </button>
            </div>
            {mailMsg ? (
              <p
                className={`mt-2.5 rounded-xl px-3 py-2 text-xs font-medium ${
                  mailTone === "ok"
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                    : mailTone === "warn"
                      ? "border border-amber-200 bg-amber-50 text-amber-800"
                      : "border border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {mailMsg}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void copySummary()}
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-4 text-xs font-semibold text-[#475569] transition hover:bg-[#f8fafc]"
              >
                {copied ? "Copied bill summary!" : "Copy summary"}
              </button>
              {pdfHref ? (
                <a
                  href={pdfHref}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#dbe2ee] bg-[#f8fafc] px-4 text-xs font-semibold text-[#13162b] transition hover:bg-[#eef2f7]"
                >
                  Download PDF
                </a>
              ) : null}
            </div>
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="h-10 rounded-xl bg-[#f1f5f9] px-5 text-xs font-semibold text-[#334155] transition hover:bg-[#e2e8f0]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
