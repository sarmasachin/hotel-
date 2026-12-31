"use client";

import { useState, type FormEvent } from "react";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

export type OwnerSettings = {
  name: string;
  upiId: string;
  open: boolean;
  gstPercent: number;
  gstin: string;
  openTime: string;
  closeTime: string;
};

export function OwnerSettingsForm({
  slug,
  settings,
  onSaved,
}: {
  slug: string;
  settings: OwnerSettings;
  onSaved: (next: OwnerSettings) => void;
}) {
  const [name, setName] = useState(settings.name);
  const [upiId, setUpiId] = useState(settings.upiId);
  const [open, setOpen] = useState(settings.open);
  const [gstPercent, setGstPercent] = useState(String(settings.gstPercent || 0));
  const [gstin, setGstin] = useState(settings.gstin || "");
  const [openTime, setOpenTime] = useState(settings.openTime || "");
  const [closeTime, setCloseTime] = useState(settings.closeTime || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/owner/settings", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, name, upiId, open, gstPercent: Number(gstPercent), gstin, openTime, closeTime }),
      });
      const data = await safeReadJson<{ settings?: OwnerSettings; }>(response);
      if (!response.ok || !data?.ok || !data.settings) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't save settings."));
      } else {
        setName(data.settings.name);
        setUpiId(data.settings.upiId);
        setOpen(data.settings.open);
        setGstPercent(String(data.settings.gstPercent || 0));
        setGstin(data.settings.gstin || "");
        setOpenTime(data.settings.openTime || "");
        setCloseTime(data.settings.closeTime || "");
        onSaved(data.settings);
        setSaved(true);
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleOpen() {
    if (busy) return;
    const nextOpen = !open;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/owner/settings", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, open: nextOpen }),
      });
      const data = await safeReadJson<{ settings?: OwnerSettings; }>(response);
      if (!response.ok || !data?.ok || !data.settings) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update open status."));
      } else {
        setOpen(data.settings.open);
        onSaved(data.settings);
        setSaved(true);
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl bg-white px-5 py-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-xl font-semibold tracking-tight">Restaurant settings</h2>
      <p className="mt-1 text-sm text-slate-500">
        Name and UPI show on the guest menu and Pay Now. Closed blocks new orders.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 px-4 py-4">
        <div>
          <p className="font-semibold">{open ? "Open for orders" : "Closed"}</p>
          <p className="text-sm text-neutral-600">
            {open ? "Guests can place orders from the table QR." : "Guests can view the menu but cannot order."}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void toggleOpen()}
          className={`h-11 min-w-[8rem] rounded-full px-5 text-sm font-semibold disabled:opacity-60 ${
            open ? "border border-neutral-300 bg-white" : "bg-neutral-900 text-white"
          }`}
        >
          {open ? "Mark closed" : "Mark open"}
        </button>
      </div>

      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        <label className="block text-sm text-neutral-600">
          Restaurant name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            minLength={2}
            maxLength={60}
            className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
          />
        </label>
        <label className="block text-sm text-neutral-600">
          GST %
          <input value={gstPercent} onChange={(event) => setGstPercent(event.target.value)} type="number" min={0} max={28} className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900" />
        </label>
        <label className="block text-sm text-neutral-600">
          GSTIN
          <input value={gstin} onChange={(event) => setGstin(event.target.value)} maxLength={15} className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-neutral-600">
            Opens
            <input value={openTime} onChange={(event) => setOpenTime(event.target.value)} placeholder="10:00" className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900" />
          </label>
          <label className="block text-sm text-neutral-600">
            Closes
            <input value={closeTime} onChange={(event) => setCloseTime(event.target.value)} placeholder="22:00" className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900" />
          </label>
        </div>
        <label className="block text-sm text-neutral-600">
          UPI ID
          <input
            value={upiId}
            onChange={(event) => setUpiId(event.target.value)}
            required
            maxLength={120}
            spellCheck={false}
            placeholder="restaurant@upi"
            className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
          />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {saved && !error ? <p className="text-sm text-emerald-700">Saved. Guest menu uses these values.</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="h-12 w-full rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save settings"}
        </button>
      </form>
    </section>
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
