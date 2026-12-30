"use client";

import type { ReactNode } from "react";
import { Sparkline } from "@/components/owner/OwnerCharts";
import type { HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { formatHousekeepingStatus, parseHousekeepingStatus } from "@/lib/hotel-housekeeping";

export type HoTone = "ok" | "warn" | "bad" | "info" | "brand" | "neutral";

export function HoPageHead({
  eyebrow,
  title,
  detail,
  meta,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  detail?: string;
  meta?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="ho-card ho-page-head">
      <div className="min-w-0 flex-1">
        {eyebrow ? <p className="ho-eyebrow">{eyebrow}</p> : null}
        <h2 className={eyebrow ? "mt-1" : undefined}>{title}</h2>
        {detail ? <p className="ho-lead">{detail}</p> : null}
        {meta ? <p className="ho-meta">{meta}</p> : null}
        {children}
      </div>
      {actions ? <div className="ho-page-actions">{actions}</div> : null}
    </section>
  );
}

export function HoPill({ tone = "neutral", children }: { tone?: HoTone; children: ReactNode }) {
  return <span className={`ho-pill ho-pill-${tone}`}>{children}</span>;
}

export function HoEmpty({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="ho-card ho-empty">
      <p>{title}</p>
      {detail ? <span>{detail}</span> : null}
    </div>
  );
}

export function HoNotice({ tone, children }: { tone: "error" | "ok"; children: ReactNode }) {
  return <p className={`ho-notice ho-notice-${tone}`}>{children}</p>;
}

const KPI_PATHS: Record<string, string[]> = {
  orders: ["M8 4h8l1.2 3H6.8L8 4Z", "M6 7h12v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7Z"],
  sales: ["M12 4v16", "M8.5 8.5c.8-1.2 2-1.8 3.5-1.8 2.2 0 3.5 1.2 3.5 2.8 0 3.4-7 1.8-7 5.2 0 1.6 1.4 2.8 3.6 2.8 1.6 0 2.9-.7 3.6-1.8"],
  rooms: ["M5 20V6.5A1.5 1.5 0 0 1 6.5 5H14v15", "M14 10h3.5A1.5 1.5 0 0 1 19 11.5V20", "M4 20h16"],
  folio: ["M4 8h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8Z", "M4 8V7a2 2 0 0 1 2-2h9", "M15 13h3"],
  checkin: ["M12 5v10", "M8 11l4 4 4-4", "M5 19h14"],
  kitchen: ["M5 11h14v8H5z", "M8 11V8a4 4 0 0 1 8 0v3"],
  housekeeping: ["M5 19h14", "M8 19V9l4-4 4 4v10"],
};

export function HoKpi({
  title,
  value,
  detail,
  spark,
  icon,
}: {
  title: string;
  value: string;
  detail: string;
  spark?: number[];
  icon: keyof typeof KPI_PATHS;
}) {
  return (
    <article className="ho-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">{title}</p>
          <p className="mt-3 text-[30px] font-semibold leading-none tracking-tight">{value}</p>
          <p className="mt-2 text-xs font-medium text-[#6b7386]">{detail}</p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <span className="ho-kpi-icon">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {KPI_PATHS[icon].map((d) => (
                <path key={d} d={d} />
              ))}
            </svg>
          </span>
          {spark ? <Sparkline values={spark} color="#7c5cfc" /> : null}
        </div>
      </div>
    </article>
  );
}

export function stayTone(occupied: boolean): HoTone {
  return occupied ? "ok" : "neutral";
}

export function housekeepingTone(status?: HousekeepingStatus | string): HoTone {
  if (status === "dirty") return "bad";
  if (status === "cleaning") return "warn";
  return "ok";
}

export function HousekeepingPill({ status }: { status?: HousekeepingStatus | string }) {
  const parsed = parseHousekeepingStatus(status) || "ready";
  return <HoPill tone={housekeepingTone(parsed)}>{formatHousekeepingStatus(parsed)}</HoPill>;
}

export function orderTone(status: string): HoTone {
  if (status === "received") return "brand";
  if (status === "preparing") return "warn";
  if (status === "ready") return "ok";
  if (status === "served") return "info";
  return "neutral";
}
