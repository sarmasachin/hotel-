"use client";

import { useEffect, useState, type FormEvent } from "react";
import { readBrowserCookie } from "@/components/reception/reception-ui";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type Gateway = {
  keyId: string;
  keySecretSet: boolean;
  webhookSecretSet: boolean;
  enabled: boolean;
};

export function OwnerGatewayForm({ slug }: { slug: string }) {
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [gateway, setGateway] = useState<Gateway | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    let stop = false;
    void fetch(`/api/owner/gateway?slug=${encodeURIComponent(slug)}`, { credentials: "same-origin", cache: "no-store" })
      .then((response) => response.json())
      .then((data: { ok?: boolean; gateway?: Gateway; error?: string }) => {
        if (stop) return;
        if (!data?.ok || !data.gateway) {
          setError(friendlyAppError(data?.error, undefined, "Couldn't load payment gateway."));
          return;
        }
        setGateway(data.gateway);
        setKeyId(data.gateway.keyId);
      })
      .catch(() => {
        if (!stop) setError("No internet connection. Please check your connection and try again.");
      });
    return () => {
      stop = true;
    };
  }, [slug]);

  async function save(clear = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    setSaved("");
    try {
      const response = await fetch("/api/owner/gateway", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify(clear ? { slug, clear: true } : { slug, keyId, keySecret, webhookSecret }),
      });
      const data = await safeReadJson<{ gateway?: Gateway }>(response);
      if (!response.ok || !data?.ok || !data.gateway) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't save payment gateway."));
        return;
      }
      setGateway(data.gateway);
      setKeyId(data.gateway.keyId);
      setKeySecret("");
      setWebhookSecret("");
      setSaved(clear ? "Gateway keys removed. Guests use staff-confirmed UPI." : data.gateway.enabled ? "Saved. Pay Now can take online payment." : "Saved. Add both key ID and secret to turn online payment on.");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save(false);
  }

  return (
    <section className="mt-4 rounded-2xl bg-white px-5 py-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-xl font-semibold tracking-tight">Online payment</h2>
      <p className="mt-1 text-sm text-slate-500">
        Razorpay keys stay on the server. Guests pay on Pay Now only after a key ID and secret are saved. Without keys, staff still confirm UPI.
      </p>
      <p className="mt-2 text-sm text-neutral-600">
        {gateway?.enabled ? "Online payment is on." : "Online payment is off."}
        {gateway?.keySecretSet ? " Key secret is saved." : ""}
        {gateway?.webhookSecretSet ? " Webhook secret is saved." : ""}
      </p>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <label className="block text-sm text-neutral-600">
          Razorpay key ID
          <input
            value={keyId}
            onChange={(event) => setKeyId(event.target.value)}
            spellCheck={false}
            placeholder="rzp_test_..."
            className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
          />
        </label>
        <label className="block text-sm text-neutral-600">
          Razorpay key secret
          <input
            value={keySecret}
            onChange={(event) => setKeySecret(event.target.value)}
            type="password"
            autoComplete="new-password"
            placeholder={gateway?.keySecretSet ? "Leave blank to keep the saved secret" : "Key secret"}
            className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
          />
        </label>
        <label className="block text-sm text-neutral-600">
          Webhook secret
          <input
            value={webhookSecret}
            onChange={(event) => setWebhookSecret(event.target.value)}
            type="password"
            autoComplete="new-password"
            placeholder={gateway?.webhookSecretSet ? "Leave blank to keep the saved secret" : "Optional webhook secret"}
            className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
          />
        </label>
        <p className="text-sm text-neutral-500">Webhook URL: /api/orders/gateway/webhook</p>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {saved && !error ? <p className="text-sm text-emerald-700">{saved}</p> : null}
        <button type="submit" disabled={busy} className="h-12 w-full rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? "Saving…" : "Save gateway"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(true)}
          className="h-12 w-full rounded-full border border-neutral-300 text-sm font-semibold disabled:opacity-60"
        >
          Remove gateway keys
        </button>
      </form>
    </section>
  );
}
