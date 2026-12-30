"use client";

import { useState } from "react";

const CHOICES = [
  { kind: "towel", label: "Towel" },
  { kind: "water", label: "Water" },
  { kind: "housekeeping", label: "Clean room" },
] as const;

export function HotelGuestRequests({
  slug,
  token,
  unlockSession,
}: {
  slug: string;
  token: string;
  unlockSession: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  async function send(kind: string, label: string) {
    if (busy) return;
    setBusy(kind);
    setMessage("");
    try {
      const response = await fetch("/api/hotel/room-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, token, unlockSession, kind }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      setMessage(data.ok ? `${label} request sent.` : data.error || "Could not send request.");
    } catch {
      setMessage("Network error. Try again.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-12 w-full items-center justify-center rounded-full border border-[#f4efe6]/35 bg-transparent text-sm font-semibold text-[#f4efe6]"
      >
        Housekeeping
      </button>
      {open ? (
        <div className="mt-3 grid gap-2">
          {CHOICES.map((choice) => (
            <button
              key={choice.kind}
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void send(choice.kind, choice.label)}
              className="flex h-11 items-center justify-center rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510] disabled:opacity-60"
            >
              {busy === choice.kind ? "Sending…" : choice.label}
            </button>
          ))}
          {message ? <p className="text-center text-sm text-[#d8d0c4]">{message}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
