"use client";

import { useState } from "react";
import { safeReadJson } from "@/lib/app-error";

export function GuestTableActions({ slug, table }: { slug: string; table: string | null }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");

  async function send(kind: "waiter" | "bill") {
    if (!table || busy) return;
    setBusy(kind);
    setMessage("");
    try {
      const response = await fetch("/api/service", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, table, kind }),
      });
      const data = await safeReadJson<object>(response);
      setMessage(data?.ok ? (kind === "bill" ? "Bill requested. Staff will bring it." : "Waiter called.") : data?.error || "Couldn't send request. Please try again.");
    } catch {
      setMessage("No internet connection. Please check your connection and try again.");
    } finally {
      setBusy("");
    }
  }

  if (!table) return null;

  return (
    <div className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => void send("waiter")}
          className="h-10 rounded-full border border-neutral-300 text-sm font-semibold disabled:opacity-60"
        >
          {busy === "waiter" ? "Calling…" : "Call waiter"}
        </button>
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => void send("bill")}
          className="h-10 rounded-full border border-neutral-300 text-sm font-semibold disabled:opacity-60"
        >
          {busy === "bill" ? "Sending…" : "Request bill"}
        </button>
      </div>
      {message ? <p className="mt-2 text-sm text-neutral-600">{message}</p> : null}
    </div>
  );
}
