"use client";

import { useState } from "react";
import { HotelOwnerPasswordForm } from "@/components/hotel/HotelOwnerPasswordForm";
import { HotelOwnerStaffPanel } from "@/components/hotel/HotelOwnerStaffPanel";
import { HotelOwnerRatesForm, type HotelRateSettings } from "@/components/hotel/HotelOwnerRatesForm";
import { HotelOwnerServiceSettingsForm } from "@/components/hotel/HotelOwnerServiceSettingsForm";
import { HotelOwnerPricingForm } from "@/components/hotel/HotelOwnerPricingForm";
import { HoNotice, HoPageHead } from "@/components/hotel/HotelOwnerUi";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export type HotelControlSettings = {
  name: string;
  reception: string;
  phone: string;
  address: string;
  roomServiceOpen: boolean;
  checkInTime: string;
  checkOutTime: string;
  prepTimeLabel?: string;
  disabledServices?: string[];
} & HotelRateSettings;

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
  const [checkInTime, setCheckInTime] = useState(settings.checkInTime || "14:00");
  const [checkOutTime, setCheckOutTime] = useState(settings.checkOutTime || "11:00");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [source, setSource] = useState(settings);
  if (settings !== source) {
    setSource(settings);
    setName(settings.name);
    setReception(settings.reception);
    setPhone(settings.phone);
    setAddress(settings.address);
    setRoomServiceOpen(settings.roomServiceOpen);
    setCheckInTime(settings.checkInTime || "14:00");
    setCheckOutTime(settings.checkOutTime || "11:00");
  }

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
        body: JSON.stringify({ slug, name, reception, phone, address, roomServiceOpen, checkInTime, checkOutTime }),
      });
      const data = await safeReadJson<{ settings?: HotelControlSettings }>(response);
      if (!response.ok || !data?.ok || !data.settings) {
        setError(responseError(response, data, "Couldn't save your control settings. Please try again."));
      } else {
        onSaved(data.settings);
        setOk("Control settings saved.");
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Property"
        title="Hotel control"
        detail="Update the hotel profile, open or close room service, and manage staff logins below."
      />
      <form onSubmit={(e) => void save(e)} className="ho-card p-5">
        <h2 className="text-lg font-semibold tracking-tight">Property details</h2>
        <p className="mt-1 text-sm text-[#8b93a7]">Name, reception line, phone, and address shown to the property team.</p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-[#5d6578] sm:col-span-2">
            Hotel name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={80}
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
            />
          </label>
          <label className="block text-sm text-[#5d6578]">
            Reception line
            <input
              value={reception}
              onChange={(e) => setReception(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
            />
          </label>
          <label className="block text-sm text-[#5d6578]">
            Phone
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={40}
              placeholder=""
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
            />
          </label>
          <label className="block text-sm text-[#5d6578] sm:col-span-2">
            Address
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={160}
              placeholder=""
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
            />
          </label>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-[#5d6578]">
            Check-in time
            <input
              type="time"
              value={checkInTime}
              onChange={(e) => setCheckInTime(e.target.value)}
              required
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
            />
          </label>
          <label className="block text-sm text-[#5d6578]">
            Check-out time
            <input
              type="time"
              value={checkOutTime}
              onChange={(e) => setCheckOutTime(e.target.value)}
              required
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
            />
          </label>
        </div>

        <label className="mt-5 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#eceef5] bg-[#f7f8fc] px-4 py-4">
          <span>
            <span className="block text-sm font-semibold text-[#1f2430]">Room service open</span>
            <span className="mt-1 block text-xs text-[#8b93a7]">
              When off, guests cannot place room-service orders.
            </span>
          </span>
          <span className="ho-switch">
            <input type="checkbox" checked={roomServiceOpen} onChange={(e) => setRoomServiceOpen(e.target.checked)} />
            <span />
          </span>
        </label>

        {error ? (
          <div className="mt-3">
            <HoNotice tone="error">{error}</HoNotice>
          </div>
        ) : null}
        {ok ? (
          <div className="mt-3">
            <HoNotice tone="ok">{ok}</HoNotice>
          </div>
        ) : null}
        <button type="submit" disabled={busy} className="ho-btn mt-5">
          {busy ? "Saving…" : "Save control"}
        </button>
      </form>

      <HotelOwnerRatesForm
        slug={slug}
        settings={{ roomRates: settings.roomRates, gstPercent: settings.gstPercent, gstin: settings.gstin }}
        onSaved={(billing) => onSaved({ ...settings, ...billing })}
      />

      <HotelOwnerPricingForm slug={slug} />

      <HotelOwnerServiceSettingsForm
        slug={slug}
        prepTimeLabel={settings.prepTimeLabel || "~20–25 min"}
        disabledServices={settings.disabledServices || []}
        onSaved={(service) => onSaved({ ...settings, ...service })}
      />

      <HotelOwnerPasswordForm slug={slug} />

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
