"use client";

import { useState } from "react";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";
import { HOTEL_ROOM_REQUEST_OPTIONS } from "@/lib/hotel-room-request-options";

import type { StayPhase } from "@/lib/hotel-stay";

export function HotelGuestRequests({
  slug,
  token,
  unlockSession,
  disabledServices = [],
  onStayEnded,
}: {
  slug: string;
  token: string;
  unlockSession: string;
  disabledServices?: string[];
  onStayEnded?: (phase: StayPhase) => void;
}) {
  const visibleOptions = HOTEL_ROOM_REQUEST_OPTIONS.filter((opt) => !disabledServices.includes(opt.kind));
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function send(kind: string, label: string) {
    if (busy) return;
    setBusy(kind);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/hotel/room-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          token,
          unlockSession,
          kind,
          note: note.trim().slice(0, 120),
        }),
      });
      const data = await safeReadJson<{ stayPhase?: StayPhase }>(response);
      if (data?.stayPhase && data.stayPhase !== "active") {
        onStayEnded?.(data.stayPhase);
        return;
      }
      if (!response.ok || !data?.ok) {
        setIsError(true);
        setMessage(friendlyAppError(data?.error, response.status, "Couldn't send request. Please try again."));
        return;
      }
      setIsError(false);
      setMessage(`${label} request sent. Staff will bring it shortly.`);
      setNote("");
    } catch (err) {
      setIsError(true);
      setMessage(friendlyFetchError(err));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="hr-sans">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-12 w-full items-center justify-center rounded-full border border-[#f4efe6]/35 bg-transparent text-sm font-semibold text-[#f4efe6]"
      >
        Housekeeping & extra services
      </button>
      {open ? (
        <div className="hr-req-panel">
          <label className="hr-req-note-label">
            Optional note
            <input
              type="text"
              value={note}
              maxLength={120}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. 2 extra blankets, geyser not working"
              disabled={Boolean(busy)}
              className="hr-req-note"
            />
          </label>
          <div className="hr-req-grid">
            {visibleOptions.length === 0 ? (
              <p className="text-xs text-[#d8d0c4]">Extra services are currently unavailable. Please call reception.</p>
            ) : (
              visibleOptions.map((choice) => (
                <button
                  key={choice.kind}
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => void send(choice.kind, choice.label)}
                  className="hr-req-btn"
                >
                  {busy === choice.kind ? "Sending…" : choice.label}
                </button>
              ))
            )}
          </div>
          {message ? (
            <p className={`hr-req-msg ${isError ? "hr-req-msg-error" : "hr-req-msg-ok"}`}>
              {message}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
