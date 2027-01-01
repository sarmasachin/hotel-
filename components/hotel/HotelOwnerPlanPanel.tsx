"use client";

import { useCallback, useEffect, useState } from "react";
import { HoEmpty, HoNotice, HoPill } from "@/components/hotel/HotelOwnerUi";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { IconCheck, IconCopy, IconRefresh } from "@/components/hotel/HotelOwnerGuestIcons";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type Plan = {
  id: string;
  name: string;
  amountLabel: string;
  days: number;
  detail: string;
};

type Invoice = {
  id: string;
  planId: string;
  amountLabel: string;
  status: "due" | "paid";
  createdAt: number;
  paidAt: number | null;
  reference: string;
};

type Billing = {
  planId: string;
  planName: string;
  status: string;
  amountLabel: string;
  renewsAt: number | null;
  plans: Plan[];
  invoices: Invoice[];
};

function stamp(value: number | null) {
  if (!value) return "No renewal date";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function shortDate(value: number | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function daysLeftText(renewsAt: number | null) {
  if (!renewsAt) return "Flexible";
  const diff = Math.ceil((renewsAt - Date.now()) / (24 * 60 * 60 * 1000));
  if (diff < 0) return "Expired";
  if (diff === 0) return "Renews today";
  return `${diff} day${diff === 1 ? "" : "s"} left`;
}

export function HotelOwnerPlanPanel({ slug }: { slug: string }) {
  const [billing, setBilling] = useState<Billing | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState("");
  const [copiedId, setCopiedId] = useState("");

  const load = useCallback(async (showSpin = false) => {
    if (showSpin) setLoading(true);
    try {
      const res = await fetch(`/api/hotel-owner/billing?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ billing?: Billing }>(res);
      if (!res.ok || !data?.ok || !data.billing) {
        setError(responseError(res, data, "Couldn't load your subscription plan right now. Please refresh."));
        return;
      }
      setBilling(data.billing);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load your subscription plan right now. Please check your connection."));
    } finally {
      if (showSpin) setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(false); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function post(body: Record<string, string>) {
    setBusy(body.action || "save");
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/hotel-owner/billing", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, ...body }),
      });
      const data = await safeReadJson<{ billing?: Billing }>(res);
      if (!res.ok || !data?.ok || !data.billing) {
        setError(responseError(res, data, "Couldn't update your billing request right now. Please try again."));
        return;
      }
      setBilling(data.billing);
      if (body.action === "pay") setReference("");
      setNotice(body.action === "pay" ? "Payment recorded. Your plan is now active." : "Invoice created. Complete payment and save your reference below.");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy("");
    }
  }

  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? "" : prev)), 1500);
    } catch {
      setCopiedId("");
    }
  };

  const due = billing?.invoices.find((inv) => inv.status === "due");
  const paidCount = billing?.invoices.filter((inv) => inv.status === "paid").length || 0;
  const dueCount = billing?.invoices.filter((inv) => inv.status === "due").length || 0;
  const isExpired = billing?.status === "expired";

  return (
    <div className="space-y-5">
      <section className="ho-hero ho-plan-hero space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="ho-hero-eyebrow"><span className="ho-hero-dot" />QorMenu Software Membership</span>
              {billing ? (
                <span className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${isExpired ? "border-red-300/40 bg-red-500/20 text-red-200" : "border-emerald-300/40 bg-emerald-500/20 text-emerald-200"}`}>
                  {billing.status}
                </span>
              ) : null}
            </div>
            <h2 className="mt-3.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {billing ? `${billing.planName} Plan` : "Hotel admin billing"}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Manage your Hotel OS software subscription, renewals, and payment invoices. Guest stay bills live on the Bills tab.
            </p>
          </div>
          <button type="button" disabled={loading} onClick={() => void load(true)} className="ho-hero-btn-ghost gap-2 self-start lg:self-auto disabled:opacity-60">
            <IconRefresh className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Syncing…" : "Refresh"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="ho-plan-tile is-ok">
            <p className="ho-hero-tile-label">Current tier</p>
            <p className="ho-hero-tile-val">{billing?.planName || "—"}</p>
            <p className="ho-hero-tile-sub">{billing?.amountLabel || "Loading…"}</p>
          </div>
          <div className="ho-plan-tile">
            <p className="ho-hero-tile-label">Renewal date</p>
            <p className="ho-hero-tile-val text-lg">{shortDate(billing?.renewsAt || null)}</p>
            <p className="ho-hero-tile-sub">{daysLeftText(billing?.renewsAt || null)}</p>
          </div>
          <div className={`ho-plan-tile ${dueCount > 0 ? "is-due" : ""}`}>
            <p className="ho-hero-tile-label">Pending invoices</p>
            <p className="ho-hero-tile-val">{dueCount}</p>
            <p className="ho-hero-tile-sub">{dueCount > 0 ? "Awaiting reference" : "All caught up"}</p>
          </div>
          <div className="ho-plan-tile">
            <p className="ho-hero-tile-label">Paid invoices</p>
            <p className="ho-hero-tile-val">{paidCount}</p>
            <p className="ho-hero-tile-sub">Billing history</p>
          </div>
        </div>
      </section>

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}

      {due ? (
        <section className="ho-plan-due space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-amber-700">Action required</p>
              <h3 className="mt-0.5 text-lg font-bold text-[#13162b]">Pay invoice {due.id}</h3>
              <p className="mt-1 text-xs text-[#64748b]">
                Transfer <b className="text-[#13162b]">{due.amountLabel}</b> via UPI / bank transfer, then paste your transaction reference below to activate immediately.
              </p>
            </div>
            <button
              type="button" onClick={() => void copyId(due.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3 text-xs font-bold text-amber-800 hover:bg-amber-50"
            >
              {copiedId === due.id ? <IconCheck className="h-3.5 w-3.5" /> : <IconCopy className="h-3.5 w-3.5" />}
              {copiedId === due.id ? "Copied ID" : "Copy ID"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="Enter UPI UTR / bank reference number…"
              className="h-11 min-w-[230px] flex-1 rounded-xl border border-amber-200 bg-white px-3.5 text-sm font-medium text-[#13162b] outline-none placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:ring-4 focus:ring-[#6d5efc]/12"
            />
            <button
              type="button"
              disabled={busy !== "" || !reference.trim()}
              onClick={() => void post({ action: "pay", invoiceId: due.id, reference: reference.trim() })}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] px-5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(16,185,129,0.28)] transition hover:opacity-95 disabled:opacity-50"
            >
              {busy === "pay" ? "Recording…" : "Record payment"}
            </button>
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2 px-1">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-[#13162b]">Available plans</h3>
            <p className="text-xs text-[#64748b]">Upgrade or renew anytime with full billing transparency.</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {(billing?.plans || []).map((plan, idx) => {
            const isCurrent = billing?.planId === plan.id;
            const isPopular = !isCurrent && idx === 1;
            return (
              <article key={plan.id} className={`ho-plan-card ${isCurrent ? "is-current" : isPopular ? "is-popular" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className={`text-lg font-bold tracking-tight ${isCurrent ? "text-white" : "text-[#13162b]"}`}>
                      {plan.name}
                    </p>
                    <p className={`mt-1 text-xs leading-relaxed ${isCurrent ? "text-slate-300" : "text-[#64748b]"}`}>
                      {plan.detail}
                    </p>
                  </div>
                  {isCurrent ? (
                    <span className="shrink-0 rounded-full border border-emerald-300/40 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
                      Current
                    </span>
                  ) : isPopular ? (
                    <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                      Popular
                    </span>
                  ) : null}
                </div>

                <div className="mt-5 flex items-baseline gap-2">
                  <span className={`ho-plan-price ${isCurrent ? "text-white" : "text-[#0f1224]"}`}>
                    {plan.amountLabel}
                  </span>
                  <span className={`text-xs font-semibold ${isCurrent ? "text-slate-300" : "text-[#8b93a7]"}`}>
                    / {plan.days} days
                  </span>
                </div>

                <ul className={`mt-5 space-y-2 border-t pt-4 text-xs font-medium ${isCurrent ? "border-white/15 text-slate-200" : "border-[#eef1f8] text-[#475569]"}`}>
                  <li className="flex items-center gap-2"><IconCheck className={`h-3.5 w-3.5 shrink-0 ${isCurrent ? "text-emerald-300" : "text-emerald-600"}`} />Full Hotel OS, Bills, Stays &amp; CRM</li>
                  <li className="flex items-center gap-2"><IconCheck className={`h-3.5 w-3.5 shrink-0 ${isCurrent ? "text-emerald-300" : "text-emerald-600"}`} />Room QR &amp; Dining KDS included</li>
                  <li className="flex items-center gap-2"><IconCheck className={`h-3.5 w-3.5 shrink-0 ${isCurrent ? "text-emerald-300" : "text-emerald-600"}`} />GST PDF invoices &amp; analytics</li>
                </ul>

                <div className="mt-auto pt-5">
                  {plan.id === "trial" ? (
                    <p className={`text-center text-xs font-semibold ${isCurrent ? "text-emerald-200" : "text-[#8b93a7]"}`}>
                      {isCurrent ? "Active starter trial" : "Included for new hotels"}
                    </p>
                  ) : (
                    <button
                      type="button"
                      disabled={busy !== ""}
                      onClick={() => void post({ action: "start", planId: plan.id })}
                      className={`inline-flex h-10 w-full items-center justify-center rounded-xl text-xs font-bold transition disabled:opacity-50 ${
                        isCurrent
                          ? "bg-white text-[#13162b] hover:bg-slate-100"
                          : "bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] text-white shadow-[0_8px_18px_rgba(109,94,252,0.28)] hover:opacity-95"
                      }`}
                    >
                      {busy === "start" ? "Creating invoice…" : isCurrent ? `Renew ${plan.name}` : `Choose ${plan.name}`}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="px-1">
          <h3 className="text-lg font-bold tracking-tight text-[#13162b]">Software invoices</h3>
          <p className="text-xs text-[#64748b]">Complete ledger of subscription invoices &amp; payment references.</p>
        </div>
        {!billing || billing.invoices.length === 0 ? (
          <HoEmpty title="No software invoices yet" detail="Choose a plan above to generate your first billing invoice." />
        ) : (
          <div className="ho-plan-table-wrap">
            <table className="ho-plan-table w-full min-w-[660px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e7ebf4]">
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f7]">
                {billing.invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#13162b]">{inv.id}</td>
                    <td className="px-4 py-3 font-semibold capitalize text-[#334155]">{inv.planId}</td>
                    <td className="px-4 py-3 text-xs text-[#64748b]">{stamp(inv.createdAt)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#64748b]">{inv.reference || "—"}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-[#13162b]">{inv.amountLabel}</td>
                    <td className="px-4 py-3"><HoPill tone={inv.status === "paid" ? "ok" : "warn"}>{inv.status}</HoPill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
