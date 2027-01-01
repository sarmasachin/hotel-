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
    <section className="cafe-order-card">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#9b6a36]">Rate your experience</p>
      <h2 className="mt-1 font-serif text-[1.05rem] font-bold text-[#1f1712]">How was the meal?</h2>
      <div className="mt-3 flex gap-2">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={rating === value}
            onClick={() => setRating(value)}
            className={`cafe-track-rating-btn ${rating === value ? "is-active" : ""}`}
          >
            {value}
          </button>
        ))}
      </div>
      <input
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        maxLength={240}
        placeholder="Share a quick note (optional)"
        className="cafe-track-input mt-3"
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => void send()}
        className="cafe-order-cta mt-3 disabled:opacity-60"
      >
        {busy ? "Sending…" : "Send feedback"}
      </button>
      {message ? <p className="mt-2.5 text-[12.5px] font-medium text-[#5b4837]">{message}</p> : null}
    </section>
  );
}
