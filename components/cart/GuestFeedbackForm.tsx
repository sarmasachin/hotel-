"use client";

import { useState } from "react";
import { safeReadJson } from "@/lib/app-error";

export function GuestFeedbackForm({ slug, orderId, served }: { slug: string; orderId: string; served: boolean }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (!served) return null;

  async function send() {
    if (busy || rating < 1) {
      setMessage("Choose a rating from 1 to 5.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, orderId, rating, comment }),
      });
      const data = await safeReadJson<object>(response);
      setMessage(data?.ok ? "Thank you. Feedback sent." : data?.error || "Couldn't send feedback. Please try again.");
    } catch {
      setMessage("No internet connection. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-4 rounded-3xl border border-neutral-200 px-5 py-5">
      <h2 className="text-sm font-semibold">How was the meal?</h2>
      <div className="mt-3 flex gap-2">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={rating === value}
            onClick={() => setRating(value)}
            className={`h-10 w-10 rounded-full text-sm font-semibold ${rating === value ? "bg-neutral-900 text-white" : "border border-neutral-300"}`}
          >
            {value}
          </button>
        ))}
      </div>
      <input
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        maxLength={240}
        placeholder="Optional comment"
        className="mt-3 h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => void send()}
        className="mt-3 h-11 w-full rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Sending…" : "Send feedback"}
      </button>
      {message ? <p className="mt-2 text-sm text-neutral-600">{message}</p> : null}
    </section>
  );
}
