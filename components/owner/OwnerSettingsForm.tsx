"use client";

import { useState, type FormEvent } from "react";

export type OwnerSettings = {
  name: string;
  upiId: string;
  open: boolean;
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
        body: JSON.stringify({ slug, name, upiId, open }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        settings?: OwnerSettings;
      };
      if (!response.ok || !data.ok || !data.settings) {
        setError(data.error || "Could not save settings.");
      } else {
        setName(data.settings.name);
        setUpiId(data.settings.upiId);
        setOpen(data.settings.open);
        onSaved(data.settings);
        setSaved(true);
      }
    } catch {
      setError("Network error. Try again.");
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
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        settings?: OwnerSettings;
      };
      if (!response.ok || !data.ok || !data.settings) {
        setError(data.error || "Could not update open status.");
      } else {
        setOpen(data.settings.open);
        onSaved(data.settings);
        setSaved(true);
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
      <h2 className="text-xl font-semibold tracking-tight">Restaurant settings</h2>
      <p className="mt-1 text-sm text-neutral-600">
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
          {busy ? "Saving…" : "Save name & UPI"}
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
