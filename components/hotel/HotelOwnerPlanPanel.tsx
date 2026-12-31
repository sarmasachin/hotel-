"use client";

import { useCallback, useEffect, useState } from "react";
import { HoNotice, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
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
  return new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
}

export function HotelOwnerPlanPanel({ slug }: { slug: string }) {
  const [billing, setBilling] = useState<Billing | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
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
    }
  }, [slug]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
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
      setNotice(body.action === "pay" ? "Payment recorded. The plan is active." : "Invoice created. Pay it, then save the reference.");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy("");
    }
  }

  const due = billing?.invoices.find((invoice) => invoice.status === "due");

  return (
    <div className="space-y-5">
      <HoPageHead
        eyebrow="Software plan"
        title="Hotel admin billing"
        detail="This is the owner subscription for the hotel software. Guest stay bills stay on the Bills tab."
        meta={billing ? `${billing.planName} · ${billing.status}` : "Loading plan"}
      />
      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}
      {billing ? (
        <section className="ho-card p-5">
          <div className="flex flex-wrap items-center gap-2">
            <HoPill tone={billing.status === "expired" ? "bad" : "ok"}>{billing.status}</HoPill>
            <p className="text-sm font-semibold">{billing.planName}</p>
            <p className="text-sm text-[#8b93a7]">{billing.amountLabel}</p>
          </div>
          <p className="mt-2 text-sm text-[#5d6578]">Renews: {stamp(billing.renewsAt)}</p>
        </section>
      ) : null}
      <section className="grid gap-3 md:grid-cols-3">
        {(billing?.plans || []).map((plan) => (
          <article key={plan.id} className="ho-card p-5">
            <p className="text-lg font-semibold">{plan.name}</p>
            <p className="mt-1 text-sm text-[#5d6578]">{plan.detail}</p>
            <p className="mt-3 text-xl font-semibold">{plan.amountLabel}</p>
            <p className="text-xs text-[#8b93a7]">{plan.days} days</p>
            {plan.id === "trial" ? (
              <p className="mt-4 text-sm text-[#8b93a7]">New owners start on trial.</p>
            ) : (
              <button
                type="button"
                disabled={busy !== ""}
                onClick={() => void post({ action: "start", planId: plan.id })}
                className="mt-4 rounded-full bg-[#7c5cfc] px-4 py-2 text-sm font-semibold text-white"
              >
                {busy === "start" ? "Creating…" : `Choose ${plan.name}`}
              </button>
            )}
          </article>
        ))}
      </section>
      {due ? (
        <section className="ho-card p-5">
          <h2 className="text-lg font-semibold">Pay invoice {due.id}</h2>
          <p className="mt-1 text-sm text-[#5d6578]">
            Transfer {due.amountLabel}, then save the UPI or bank reference.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="UPI or bank reference"
              className="min-w-[220px] flex-1 rounded-xl border border-[#eceef5] px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={busy !== ""}
              onClick={() => void post({ action: "pay", invoiceId: due.id, reference })}
              className="rounded-full bg-[#7c5cfc] px-4 py-2 text-sm font-semibold text-white"
            >
              {busy === "pay" ? "Saving…" : "Record payment"}
            </button>
          </div>
        </section>
      ) : null}
      <section className="ho-card p-5">
        <h2 className="text-lg font-semibold">Invoices</h2>
        {!billing || billing.invoices.length === 0 ? (
          <p className="mt-3 text-sm text-[#8b93a7]">No software invoices yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {billing.invoices.map((invoice) => (
              <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eceef5] px-3 py-3">
                <span className="text-sm font-semibold">
                  {invoice.id} · {invoice.planId} · {invoice.amountLabel}
                </span>
                <HoPill tone={invoice.status === "paid" ? "ok" : "warn"}>{invoice.status}</HoPill>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
