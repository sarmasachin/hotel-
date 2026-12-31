"use client";

import { useState } from "react";
import { HOTEL_ROOM_REQUEST_OPTIONS } from "@/lib/hotel-room-request-options";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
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

  return (
    <form onSubmit={(e) => void save(e)} className="ho-card space-y-4 p-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Guest prep time &amp; extra services</h2>
        <p className="mt-1 text-sm text-[#8b93a7]">
          Customize the estimated delivery time shown after ordering and turn seasonal extra services ON/OFF.
        </p>
      </div>

      <label className="block max-w-xs text-sm text-[#5d6578]">
        Estimated prep time
        <input
          value={prep}
          onChange={(e) => setPrep(e.target.value)}
          required
          minLength={2}
          maxLength={30}
          placeholder="~20–25 min"
          className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
        />
      </label>

      <div>
        <p className="text-sm font-medium text-[#5d6578]">Available room request services</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {HOTEL_ROOM_REQUEST_OPTIONS.map((opt) => {
            const enabled = !disabled.includes(opt.kind);
            return (
              <label
                key={opt.kind}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#eceef5] bg-[#f7f8fc] px-3 py-2.5 text-sm"
              >
                <span className={enabled ? "font-medium text-[#1f2430]" : "text-[#8b93a7] line-through"}>{opt.label}</span>
                <span className="ho-switch">
                  <input type="checkbox" checked={enabled} onChange={() => toggleService(opt.kind)} />
                  <span />
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {ok ? <HoNotice tone="ok">{ok}</HoNotice> : null}
      <button type="submit" disabled={busy} className="ho-btn">
        {busy ? "Saving…" : "Save guest services"}
      </button>
    </form>
  );
}
