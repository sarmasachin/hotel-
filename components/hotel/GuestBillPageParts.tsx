"use client";

import { formatHotelRupee } from "@/lib/demo-hotel";
import type { StayFolioPublic } from "@/lib/hotel-folio";

export function BillGroup({
  title,
  lines,
  empty,
  hideIfEmpty,
}: {
  title: string;
  lines: StayFolioPublic["lines"];
  empty: string;
  hideIfEmpty?: boolean;
}) {
  if (hideIfEmpty && lines.length === 0) return null;
  return (
    <div className="mt-5">
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#8b93a7]">
        {title}
      </p>
      {lines.length === 0 ? (
        <p className="mt-2 text-sm text-[#8b93a7]">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-[#eceef5] text-sm">
          {lines.map((line) => (
            <li key={line.id} className="flex items-start justify-between gap-3 py-2.5">
              <span className="min-w-0 text-[#1f2430]">{line.label}</span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatHotelRupee(line.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#8b93a7]">
        {label}
      </dt>
      <dd className="mt-1.5 text-sm font-medium text-[#1f2430]">{value}</dd>
    </div>
  );
}

export function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={`flex justify-between gap-3 ${
        strong ? "font-semibold text-[#1f2430]" : "text-[#5d6578]"
      }`}
    >
      <span>{label}</span>
      <span className="tabular-nums text-[#1f2430]">{value}</span>
    </div>
  );
}

export function phaseLabel(phase: string) {
  if (phase === "active") return "Active stay";
  if (phase === "checked_out" || phase === "not_started") return "Vacant";
  return phase;
}

export function billStatusLabel(folio: StayFolioPublic, stayPhase: string) {
  if (folio.settled) {
    if (folio.billId) return `${folio.billId}${folio.settledMethod ? ` · ${folio.settledMethod}` : ""}`;
    return folio.settledMethod ? `Settled · ${folio.settledMethod}` : "Settled";
  }
  if (stayPhase !== "active") return "Closed";
  return folio.billId || "Draft / open";
}

export function formatWhen(iso: string) {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(at));
}

export async function fetchStaffGet(url: string) {
  let res = await fetch(url, { cache: "no-store", credentials: "same-origin" });
  if (res.status === 401) {
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    res = await fetch(url, { cache: "no-store", credentials: "same-origin" });
  }
  return res;
}

export function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
