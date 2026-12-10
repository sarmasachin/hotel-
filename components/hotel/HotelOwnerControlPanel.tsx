"use client";

import { useEffect, useState } from "react";
import { HotelOwnerStaffPanel } from "@/components/hotel/HotelOwnerStaffPanel";

export type HotelControlSettings = {
  name: string;
  reception: string;
  phone: string;
  address: string;
  roomServiceOpen: boolean;
};

export function HotelOwnerControlPanel({
  slug,
  settings,
  onSaved,
}: {
  slug: string;
  settings: HotelControlSettings;
  onSaved: (next: HotelControlSettings) => void;
}) {
  const [name, setName] = useState(settings.name);
  const [reception, setReception] = useState(settings.reception);
  const [phone, setPhone] = useState(settings.phone);
  const [address, setAddress] = useState(settings.address);
  const [roomServiceOpen, setRoomServiceOpen] = useState(settings.roomServiceOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  useEffect(() => {
    setName(settings.name);
    setReception(settings.reception);
    setPhone(settings.phone);
    setAddress(settings.address);
    setRoomServiceOpen(settings.roomServiceOpen);
  }, [settings]);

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
        body: JSON.stringify({ slug, name, reception, phone, address, roomServiceOpen }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        settings?: HotelControlSettings;
      };
      if (!response.ok || !data.ok || !data.settings) {
        setError(data.error || "Could not save control settings.");
      } else {
        onSaved(data.settings);
        setOk("Control settings saved.");
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <form onSubmit={(e) => void save(e)} className="ha-surface px-5 py-5 sm:px-6">
        <h2 className="ha-display text-2xl tracking-tight">Hotel control</h2>
        <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
          Profile + room-service open/close. Staff accounts below.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-neutral-700 sm:col-span-2">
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
          <label className="block text-sm text-neutral-700">
            Reception line
            <input
              value={reception}
              onChange={(e) => setReception(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
            />
          </label>
          <label className="block text-sm text-neutral-700">
            Phone
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={40}
              placeholder="82638-76108"
              className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
            />
          </label>
          <label className="block text-sm text-neutral-700 sm:col-span-2">
            Address
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={160}
              placeholder="Mall Road, Manali"
              className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
            />
          </label>
        </div>

        <label className="mt-5 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-4">
          <span>
            <span className="block text-sm font-semibold text-neutral-900">Room service open</span>
            <span className="mt-1 block text-xs text-neutral-600">
              When off, guests cannot place room-service orders.
            </span>
          </span>
          <input
            type="checkbox"
            checked={roomServiceOpen}
            onChange={(e) => setRoomServiceOpen(e.target.checked)}
            className="h-5 w-5"
          />
        </label>

        {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
        {ok ? <p className="mt-3 text-sm text-emerald-700">{ok}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="mt-5 h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save control"}
        </button>
      </form>

      <HotelOwnerStaffPanel slug={slug} />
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
