"use client";

import { useState } from "react";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { HotelOwnerPasswordForm } from "@/components/hotel/HotelOwnerPasswordForm";
import { HotelOwnerPricingForm } from "@/components/hotel/HotelOwnerPricingForm";
import { HotelOwnerRatesForm, type HotelRateSettings } from "@/components/hotel/HotelOwnerRatesForm";
import { HotelOwnerServiceSettingsForm } from "@/components/hotel/HotelOwnerServiceSettingsForm";
import { HotelOwnerStaffPanel } from "@/components/hotel/HotelOwnerStaffPanel";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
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

type ControlTab = "property" | "rates" | "services" | "team";

const CONTROL_TABS: { id: ControlTab; label: string; hint: string }[] = [
  { id: "property", label: "Property", hint: "Profile, timings & room service" },
  { id: "rates", label: "Rates & GST", hint: "Nightly rates, GST % & seasonal pricing" },
  { id: "services", label: "Guest Services", hint: "Prep time & extra requests" },
  { id: "team", label: "Staff & Security", hint: "Password & team logins" },
];

export function HotelOwnerControlPanel({
  slug,
  settings,
  onSaved,
}: {
  slug: string;
  settings: HotelControlSettings;
  onSaved: (next: HotelControlSettings) => void;
}) {
  const [section, setSection] = useState<ControlTab>("property");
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
        setOk("Property settings saved.");
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "mt-1.5 h-11 w-full rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3.5 text-sm font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12";

  return (
    <div className="space-y-6 pb-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#13162b] via-[#1c2142] to-[#342370] p-6 text-white shadow-[0_20px_50px_rgba(19,22,43,0.18)] md:p-7">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#7c5cfc]/30 blur-3xl" aria-hidden />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#ddd6fe]">
              Property Control Center
            </span>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight md:text-3xl">
              {settings.name || "Hotel settings"}
            </h2>
            <p className="mt-1 text-sm text-slate-200/90">
              Cleanly organized settings for your property profile, GST &amp; room rates, guest services, and staff logins.
            </p>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Room Service</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold">
                <span className={`h-2 w-2 rounded-full ${roomServiceOpen ? "bg-emerald-400" : "bg-rose-400"}`} />
                {roomServiceOpen ? "Open" : "Closed"}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">GST Tax</p>
              <p className="mt-0.5 text-sm font-bold tabular-nums">
                {settings.gstPercent}%{settings.gstin ? " · GSTIN" : ""}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Timings</p>
              <p className="mt-0.5 text-sm font-bold tabular-nums">
                {settings.checkInTime} – {settings.checkOutTime}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Prep Time</p>
              <p className="mt-0.5 truncate text-sm font-bold">{settings.prepTimeLabel || "~20–25 min"}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex gap-2 overflow-x-auto rounded-2xl border border-[#e8ecf4] bg-white p-1.5 shadow-[0_6px_18px_rgba(19,22,43,0.04)]" role="tablist" aria-label="Control sections">
        {CONTROL_TABS.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(item.id)}
              className={`flex shrink-0 flex-1 flex-col items-start rounded-xl px-4 py-2.5 text-left transition ${
                active
                  ? "bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] text-white shadow-[0_8px_18px_rgba(109,94,252,0.25)]"
                  : "text-[#334155] hover:bg-[#f4f6fb]"
              }`}
            >
              <span className="text-sm font-bold whitespace-nowrap">{item.label}</span>
              <span className={`mt-0.5 hidden text-[11px] whitespace-nowrap sm:block ${active ? "text-indigo-100" : "text-[#94a3b8]"}`}>
                {item.hint}
              </span>
            </button>
          );
        })}
      </div>

      {section === "property" ? (
        <form onSubmit={(e) => void save(e)} className="rounded-3xl border border-[#e8ecf4] bg-white p-6 shadow-[0_10px_30px_rgba(19,22,43,0.04)] md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef1f7] pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#6d5efc]">General</p>
              <h3 className="mt-1 text-xl font-bold text-[#13162b]">Property profile &amp; hours</h3>
              <p className="mt-0.5 text-sm text-[#64748b]">Shown on guest room screens, booking vouchers, invoices, and staff boards.</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${roomServiceOpen ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"}`}>
              Room service {roomServiceOpen ? "ON" : "OFF"}
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#475569] sm:col-span-2">
              Hotel name
              <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} className={inputCls} />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
              Reception line
              <input value={reception} onChange={(e) => setReception(e.target.value)} required minLength={2} maxLength={120} placeholder="Reception · Ext 9" className={inputCls} />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
              Phone number
              <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} placeholder="+91 98765 43210" className={inputCls} />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#475569] sm:col-span-2">
              Full address
              <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={160} placeholder="Mall Road, Old Manali, Himachal Pradesh" className={inputCls} />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
              Default check-in time
              <input type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} required className={inputCls} />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
              Default check-out time
              <input type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} required className={inputCls} />
            </label>
          </div>

          <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-4 transition hover:border-[#c7d2fe]">
            <span>
              <span className="block text-sm font-bold text-[#13162b]">Accept room-service orders</span>
              <span className="mt-0.5 block text-xs text-[#64748b]">
                Toggle OFF to pause in-room food ordering (walk-in restaurant QR menu stays unaffected).
              </span>
            </span>
            <span className="ho-switch shrink-0">
              <input type="checkbox" checked={roomServiceOpen} onChange={(e) => setRoomServiceOpen(e.target.checked)} />
              <span />
            </span>
          </label>

          {error ? <div className="mt-4"><HoNotice tone="error">{error}</HoNotice></div> : null}
          {ok ? <div className="mt-4"><HoNotice tone="ok">{ok}</HoNotice></div> : null}

          <div className="mt-6 flex justify-end border-t border-[#eef1f7] pt-4">
            <button type="submit" disabled={busy} className="inline-flex h-11 items-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-6 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(109,94,252,0.28)] transition hover:opacity-95 disabled:opacity-60">
              {busy ? "Saving…" : "Save property settings"}
            </button>
          </div>
        </form>
      ) : null}

      {section === "rates" ? (
        <div className="space-y-6">
          <HotelOwnerRatesForm
            slug={slug}
            settings={{ roomRates: settings.roomRates, gstPercent: settings.gstPercent, gstin: settings.gstin, upiId: settings.upiId || "" }}
            onSaved={(billing) => onSaved({ ...settings, ...billing })}
          />
          <HotelOwnerPricingForm slug={slug} />
        </div>
      ) : null}

      {section === "services" ? (
        <HotelOwnerServiceSettingsForm
          slug={slug}
          prepTimeLabel={settings.prepTimeLabel || "~20–25 min"}
          disabledServices={settings.disabledServices || []}
          onSaved={(service) => onSaved({ ...settings, ...service })}
        />
      ) : null}

      {section === "team" ? (
        <div className="space-y-6">
          <HotelOwnerPasswordForm slug={slug} />
          <HotelOwnerStaffPanel slug={slug} />
        </div>
      ) : null}
    </div>
  );
}
