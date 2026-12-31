"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { formatRupee } from "@/lib/format-rupee";
import { friendlyAppError, safeReadJson } from "@/lib/app-error";

type Ops = {
  requests: { id: string; tableLabel: string; kind: "waiter" | "bill"; createdAt: number }[];
  feedback: { id: string; orderId: string; tableLabel: string; rating: number; comment: string; createdAt: number }[];
  audit: { id: string; actor: string; action: string; detail: string; at: number }[];
  closes: { id: string; closedAt: number; paidTotal: number; unpaidTotal: number; refundTotal: number; discountTotal: number }[];
};

export function OwnerOpsPanels({ slug, mode }: { slug: string; mode: "requests" | "feedback" | "audit" }) {
  const [ops, setOps] = useState<Ops | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/owner/ops?slug=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" });
      const data = await safeReadJson<Ops>(response);
      if (!response.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, response.status, "Couldn't load activity right now. Please refresh."));
        return;
      }
      setOps(data);
      setError("");
    } catch {
      setError("No internet connection. Please check your connection and try again.");
    }
  }, [slug]);

  useEffect(() => startClientPoll(load, 8000), [load]);

  async function closeRequest(id: string) {
    try {
      const response = await fetch("/api/owner/ops", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, action: "close_request", id }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) setError(friendlyAppError(data?.error, response.status, "Couldn't close this request. Please try again."));
      else void load();
    } catch {
      setError("No internet connection. Please check your connection and try again.");
    }
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">{mode === "requests" ? "Table requests" : mode === "feedback" ? "Guest feedback" : "Audit log"}</h2>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      {mode === "requests" ? (
        <ul className="mt-4 space-y-2">
          {(ops?.requests || []).length === 0 ? <li className="text-sm text-[#8b93a7]">No open requests.</li> : null}
          {(ops?.requests || []).map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#eceef5] px-4 py-3 text-sm">
              <span>{row.tableLabel} · {row.kind === "bill" ? "Request bill" : "Call waiter"}</span>
              <button type="button" onClick={() => void closeRequest(row.id)} className="rounded-full bg-[#7c5cfc] px-3 py-1.5 text-sm font-semibold text-white">Done</button>
            </li>
          ))}
        </ul>
      ) : null}
      {mode === "feedback" ? (
        <ul className="mt-4 space-y-2 text-sm">
          {(ops?.feedback || []).length === 0 ? <li className="text-[#8b93a7]">No feedback yet.</li> : null}
          {(ops?.feedback || []).map((row) => (
            <li key={row.id} className="rounded-2xl border border-[#eceef5] px-4 py-3">
              <p className="font-semibold">{row.rating}/5 · {row.tableLabel} · #{row.orderId}</p>
              <p className="text-[#5d6578]">{row.comment || "No comment"}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {mode === "audit" ? (
        <ul className="mt-4 space-y-2 text-sm">
          {(ops?.audit || []).length === 0 ? <li className="text-[#8b93a7]">No audit events yet.</li> : null}
          {(ops?.audit || []).map((row) => (
            <li key={row.id} className="flex justify-between gap-3 border-t border-[#f0f2f7] py-2">
              <span>{row.action} · {row.detail}</span>
              <span className="text-[#8b93a7]">{row.actor}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {mode === "audit" && (ops?.closes || []).length > 0 ? (
        <div className="mt-5">
          <h3 className="font-semibold">Recent day closes</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {ops?.closes.map((row) => (
              <li key={row.id}>Paid {formatRupee(row.paidTotal)} · unpaid {formatRupee(row.unpaidTotal)} · refunds {formatRupee(row.refundTotal)}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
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
