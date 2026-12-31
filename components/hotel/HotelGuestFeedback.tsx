"use client";

import { useState } from "react";
import { safeReadJson } from "@/lib/app-error";

import type { StayPhase } from "@/lib/hotel-stay";

export function HotelGuestFeedback({
  slug,
  token,
  unlockSession,
  onStayEnded,
}: {
  slug: string;
  token: string;
  unlockSession: string;
  onStayEnded?: (phase: StayPhase) => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function send() {
    if (busy || sent) return;
    if (rating < 1) {
      setMessage("Choose a rating from 1 to 5.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/hotel/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, token, unlockSession, rating, comment }),
      });
      const data = await safeReadJson<{ stayPhase?: StayPhase }>(response);
      if (data?.stayPhase && data.stayPhase !== "active") {
        onStayEnded?.(data.stayPhase);
        return;
      }
      if (!response.ok || !data?.ok) {
        setMessage(data?.error || "Could not send feedback.");
        if (response.status === 409) setSent(true);
        return;
      }
      setSent(true);
      setMessage("Thank you. Feedback sent.");
    } catch {
      setMessage("No internet connection. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 rounded-2xl border border-[#f4efe6]/20 bg-black/30 px-4 py-4">
      <h2 className="text-sm font-semibold text-[#f4efe6]">How was your stay?</h2>
      <div className="mt-3 flex gap-2">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={rating === value}
            disabled={sent}
            onClick={() => setRating(value)}
            className={`h-10 w-10 rounded-full text-sm font-semibold ${
              rating === value ? "bg-[#c4a574] text-[#1a1510]" : "border border-[#f4efe6]/35 text-[#f4efe6]"
            }`}
          >
            {value}
          </button>
        ))}
      </div>
      <input
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        maxLength={240}
        disabled={sent}
        placeholder="Optional comment"
        aria-label="Stay feedback comment"
        className="mt-3 h-11 w-full rounded-xl border border-[#f4efe6]/25 bg-black/20 px-3 text-sm text-[#f4efe6]"
      />
      <button
        type="button"
        disabled={busy || sent}
        onClick={() => void send()}
        className="mt-3 flex h-11 w-full items-center justify-center rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510] disabled:opacity-60"
      >
        {sent ? "Feedback sent" : busy ? "Sending…" : "Send feedback"}
      </button>
      {message ? <p className="mt-2 text-sm text-[#d8d0c4]">{message}</p> : null}
    </section>
  );
}
