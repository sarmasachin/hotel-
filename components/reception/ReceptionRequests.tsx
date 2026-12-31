"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type ServiceRequest = { id: string; tableLabel: string; kind: "waiter" | "bill" };

export function ReceptionRequests({ slug }: { slug: string }) {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/reception/requests?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ requests?: ServiceRequest[] }>(response);
      if (!response.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't load requests."));
        return;
      }
      setRequests(data.requests || []);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    }
  }, [slug]);

  useEffect(() => startClientPoll(load, 4000), [load]);

  async function closeRequest(id: string) {
    const response = await fetch("/api/reception/requests", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
      body: JSON.stringify({ slug, id }),
    });
    const data = await safeReadJson<object>(response);
    if (!response.ok || !data?.ok) setError(friendlyAppError(data?.error, undefined, "Couldn't close request."));
    else void load();
  }

  if (!error && requests.length === 0) return null;

  return (
    <section className="rounded-[22px] border border-[#f3e2b8] bg-[#fffaf0] px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-[#1f2430]">Table requests</h2>
        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#d09212]">{requests.length} open</span>
      </div>
      {error ? <p className="mt-2 text-sm text-[#d1434b]">{error}</p> : null}
      <ul className="mt-3 space-y-2">
        {requests.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3 py-2.5 text-sm">
            <span className="min-w-0 truncate font-semibold text-[#1f2430]">
              {row.tableLabel} · {row.kind === "bill" ? "Request bill" : "Call waiter"}
            </span>
            <button
              type="button"
              onClick={() => void closeRequest(row.id)}
              className="h-10 shrink-0 rounded-full bg-[#1f2430] px-4 text-sm font-semibold text-white"
            >
              Done
            </button>
          </li>
        ))}
      </ul>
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
