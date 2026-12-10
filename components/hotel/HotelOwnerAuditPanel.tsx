"use client";

import { useCallback, useEffect, useState } from "react";

type AuditEntry = {
  id: string;
  at: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  summary: string;
};

export function HotelOwnerAuditPanel({ slug }: { slug: string }) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/hotel-owner/audit?slug=${encodeURIComponent(slug)}&limit=100`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      entries?: AuditEntry[];
    };
    if (!res.ok || !data.ok) {
      setError(data.error || "Could not load audit log.");
      setReady(true);
      return;
    }
    setEntries(data.entries || []);
    setError("");
    setReady(true);
  }, [slug]);

  useEffect(() => {
    void load();
    const tick = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(tick);
  }, [load]);

  if (!ready) return <div className="mt-6 min-h-40" />;

  return (
    <div className="mt-6 space-y-4">
      <section className="ha-surface px-5 py-5 sm:px-6">
        <h2 className="ha-display text-2xl tracking-tight">Audit log</h2>
        <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
          Who changed stays, bills, staff, and control settings. OTP still goes to guest email on
          check-in / order.
        </p>
      </section>

      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {entries.length === 0 ? (
        <div className="ha-surface border-dashed px-5 py-12 text-center text-sm text-[color:var(--ha-muted)]">
          No audit events yet. Check-in, settle a bill, or update staff to start the log.
        </div>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li key={entry.id} className="ha-surface px-4 py-3 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[color:var(--ha-ink)]">{entry.summary}</p>
                  <p className="mt-1 text-xs text-[color:var(--ha-muted)]">
                    {entry.actorEmail} · {roleLabel(entry.actorRole)} · {entry.action}
                  </p>
                </div>
                <p className="shrink-0 text-xs text-[color:var(--ha-muted)]">{formatWhen(entry.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function roleLabel(role: string) {
  if (role === "owner") return "Owner";
  if (role === "reception") return "Front desk";
  if (role === "kitchen") return "Room service";
  return role;
}

function formatWhen(at: number) {
  if (!Number.isFinite(at)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(at));
}
