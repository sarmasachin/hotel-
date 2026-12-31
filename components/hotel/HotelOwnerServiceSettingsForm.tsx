"use client";

import { useState } from "react";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
import { HOTEL_ROOM_REQUEST_OPTIONS } from "@/lib/hotel-room-request-options";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export function HotelOwnerServiceSettingsForm({
  slug,
  prepTimeLabel,
  disabledServices,
  onSaved,
}: {
  slug: string;
  prepTimeLabel: string;
  disabledServices: string[];
  onSaved: (next: { prepTimeLabel: string; disabledServices: string[] }) => void;
}) {
  const [prep, setPrep] = useState(prepTimeLabel || "~20–25 min");
  const [disabled, setDisabled] = useState<string[]>(disabledServices || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  function toggleService(kind: string) {
    setDisabled((current) => (current.includes(kind) ? current.filter((k) => k !== kind) : [...current, kind]));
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
        body: JSON.stringify({
          slug,
          prepTimeLabel: prep.trim(),
          disabledServices: disabled,
        }),
      });
      const data = await safeReadJson<{ settings?: { prepTimeLabel?: string; disabledServices?: string[] } }>(response);
      if (!response.ok || !data?.ok || !data.settings) {
        setError(responseError(response, data, "Couldn't save guest service settings."));
        return;
      }
      const next = {
        prepTimeLabel: data.settings.prepTimeLabel || "~20–25 min",
        disabledServices: data.settings.disabledServices || [],
      };
      setPrep(next.prepTimeLabel);
      setDisabled(next.disabledServices);
      onSaved(next);
      setOk("Prep time and extra services updated.");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  const activeCount = HOTEL_ROOM_REQUEST_OPTIONS.length - disabled.length;

  return (
    <form onSubmit={(e) => void save(e)} className="rounded-3xl border border-[#e8ecf4] bg-white p-6 shadow-[0_10px_30px_rgba(19,22,43,0.04)] md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef1f7] pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#6d5efc]">Guest Experience</p>
          <h3 className="mt-1 text-xl font-bold text-[#13162b]">Prep time &amp; extra services</h3>
          <p className="mt-0.5 text-sm text-[#64748b]">Set delivery expectations after orders and toggle seasonal housekeeping/amenity requests ON or OFF.</p>
        </div>
        <span className="rounded-full bg-[#f4f2ff] px-3 py-1 text-xs font-bold text-[#6d5efc]">
          {activeCount}/{HOTEL_ROOM_REQUEST_OPTIONS.length} active
        </span>
      </div>

      <div className="mt-5 max-w-sm">
        <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
          Estimated delivery / prep time
          <input
            value={prep}
            onChange={(e) => setPrep(e.target.value)}
            required
            minLength={2}
            maxLength={30}
            placeholder="~20–25 min"
            className="mt-1.5 h-11 w-full rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3.5 text-sm font-semibold text-[#13162b] outline-none transition focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12"
          />
        </label>
      </div>

      <div className="mt-6">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#475569]">In-room request options</p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {HOTEL_ROOM_REQUEST_OPTIONS.map((opt) => {
            const enabled = !disabled.includes(opt.kind);
            return (
              <label
                key={opt.kind}
                className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-3 text-sm transition ${
                  enabled
                    ? "border-indigo-200 bg-[#f8f7ff] hover:border-[#6d5efc]/50"
                    : "border-[#e8ecf4] bg-[#f8fafc] opacity-75"
                }`}
              >
                <span className={enabled ? "font-semibold text-[#13162b]" : "font-medium text-[#94a3b8] line-through"}>
                  {opt.label}
                </span>
                <span className="ho-switch shrink-0">
                  <input type="checkbox" checked={enabled} onChange={() => toggleService(opt.kind)} />
                  <span />
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {error ? <div className="mt-4"><HoNotice tone="error">{error}</HoNotice></div> : null}
      {ok ? <div className="mt-4"><HoNotice tone="ok">{ok}</HoNotice></div> : null}

      <div className="mt-6 flex justify-end border-t border-[#eef1f7] pt-4">
        <button type="submit" disabled={busy} className="inline-flex h-11 items-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-6 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(109,94,252,0.28)] transition hover:opacity-95 disabled:opacity-60">
          {busy ? "Saving…" : "Save guest services"}
        </button>
      </div>
    </form>
  );
}
