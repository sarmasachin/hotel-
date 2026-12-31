"use client";

import { useEffect, useState } from "react";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type CheckoutResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayCheckout = {
  open: () => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout;
  }
}

export function PayGateway({
  slug,
  orderId,
  restaurantName,
  onPaid,
}: {
  slug: string;
  orderId: string;
  restaurantName: string;
  onPaid: () => void;
}) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    void fetch(`/api/orders/gateway?slug=${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { ok?: boolean; enabled?: boolean } | null) => {
        if (!stop && data?.ok) setEnabled(data.enabled === true);
      })
      .catch(() => {
        if (!stop) setEnabled(false);
      });
    return () => {
      stop = true;
    };
  }, [slug]);

  if (!enabled) return null;

  async function payOnline() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await loadCheckout();
      const createdResponse = await fetch("/api/orders/gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, id: orderId }),
      });
      const created = (await createdResponse.json()) as {
        ok?: boolean;
        error?: string;
        keyId?: string;
        gatewayOrderId?: string;
        amount?: number;
        currency?: string;
        name?: string;
        phone?: string;
        email?: string;
      };
      if (!createdResponse.ok || !created.ok || !created.keyId || !created.gatewayOrderId || !created.amount) {
        setError(created.error || "Could not start online payment.");
        setBusy(false);
        return;
      }
      if (!window.Razorpay) {
        setError("Online payment could not open. Try UPI or ask staff.");
        setBusy(false);
        return;
      }
      const checkout = new window.Razorpay({
        key: created.keyId,
        amount: created.amount,
        currency: created.currency || "INR",
        name: restaurantName,
        description: `Order ${orderId}`,
        order_id: created.gatewayOrderId,
        prefill: { name: created.name || "", contact: created.phone || "", email: created.email || "" },
        handler: (result: CheckoutResult) => {
          void confirmPayment(result);
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });
      checkout.open();
    } catch (err) {
      setError(friendlyFetchError(err));
      setBusy(false);
    }
  }

  async function confirmPayment(result: CheckoutResult) {
    try {
      const response = await fetch("/api/orders/gateway/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, id: orderId, ...result }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, "Payment could not be verified."));
        return;
      }
      onPaid();
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        disabled={busy}
        onClick={() => void payOnline()}
        className="flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Opening payment…" : "Pay online"}
      </button>
      <p className="mt-2 text-sm text-neutral-600">Online payment is confirmed by the restaurant gateway. UPI below still needs staff confirmation.</p>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-razorpay-checkout]");
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("checkout")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "1";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("checkout"));
    document.body.appendChild(script);
  });
}
