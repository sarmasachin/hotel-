"use client";

import { useState } from "react";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type Settings = { name: string; reception: string };

export function HotelOwnerSettingsForm({
  slug,
  settings,
  onSaved,
}: {
  slug: string;
  settings: Settings;
  onSaved: (next: Settings) => void;
}) {
  const [name, setName] = useState(settings.name);
  const [reception, setReception] = useState(settings.reception);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setOk("");
    try {
      const response = await fetch("/api/hotel-owner/settings", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, name, reception }),
      });
      const data = await safeReadJson<{ settings?: Settings }>(response);
      if (!response.ok || !data?.ok || !data.settings) {
        setError(responseError(response, data, "Couldn't save hotel settings right now. Please try again."));
      } else {
        onSaved(data.settings);
        setOk("Settings saved.");
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="mt-6 rounded-3xl border border-neutral-200 bg-[#fffcf8] px-5 py-5">
      <h2 className="text-xl font-semibold tracking-tight">Hotel settings</h2>
      <p className="mt-1 text-sm text-neutral-600">Name and reception line shown to guests on the room page.</p>
      <label className="mt-5 block text-sm text-neutral-700">
        Hotel name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={2}
          maxLength={80}
          className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
        />
      </label>
      <label className="mt-4 block text-sm text-neutral-700">
        Reception contact
        <input
          value={reception}
          onChange={(e) => setReception(e.target.value)}
          required
          minLength={2}
          maxLength={120}
          placeholder="Reception"
          className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
        />
      </label>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {ok ? <p className="mt-3 text-sm text-emerald-700">{ok}</p> : null}
      <button
        type="submit"
        disabled={busy}
        className="mt-5 h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Saving…" : "Save settings"}
      </button>
    </form>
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
