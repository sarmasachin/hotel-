"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { ExecutiveDayPoint, ExecutiveStatusSlice } from "@/lib/hotel-executive-types";

function smoothPath(coords: { x: number; y: number }[]) {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M${coords[0].x} ${coords[0].y}`;
  let d = `M${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function SmoothRevenueChart({ points }: { points: ExecutiveDayPoint[] }) {
  const [hover, setHover] = useState<{ point: ExecutiveDayPoint; x: number; y: number } | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = tipRef.current;
    if (!el || !hover) return;
    const left = Math.max(12, Math.min(hover.x + 14, window.innerWidth - 200));
    const top = Math.max(12, Math.min(hover.y - 84, window.innerHeight - 110));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [hover]);

  const width = 680;
  const height = 250;
  const padL = 54;
  const padR = 18;
  const padT = 20;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(100, ...points.map((p) => Math.max(p.totalRevenue, p.roomRevenue, p.roomServiceRevenue)));

  const xOf = (i: number) => (points.length <= 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW);
  const yOf = (v: number) => padT + plotH - (v / maxVal) * plotH;

  const totalCoords = points.map((p, i) => ({ x: xOf(i), y: yOf(p.totalRevenue) }));
  const rsCoords = points.map((p, i) => ({ x: xOf(i), y: yOf(p.roomServiceRevenue) }));
  const totalLine = smoothPath(totalCoords);
  const rsLine = smoothPath(rsCoords);
  const totalArea =
    totalCoords.length > 0
      ? `${totalLine} L${totalCoords[totalCoords.length - 1].x} ${padT + plotH} L${totalCoords[0].x} ${padT + plotH} Z`
      : "";

  const labelStep = points.length > 14 ? 5 : points.length > 8 ? 2 : 1;

  return (
    <div className="ho-chart-box" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[250px] w-full min-w-[540px]" role="img" aria-label="Revenue trend chart">
        <defs>
          <linearGradient id="hoRevGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((step) => {
          const y = padT + plotH - step * plotH;
          const val = Math.round(maxVal * step);
          const lbl = val >= 1000 ? `₹${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : `₹${val}`;
          return (
            <g key={step}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="#eef1f7" strokeDasharray={step === 0 ? undefined : "4 4"} />
              <text x={padL - 8} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="11">
                {lbl}
              </text>
            </g>
          );
        })}

        {totalArea ? <path d={totalArea} fill="url(#hoRevGrad)" /> : null}
        {totalLine ? <path d={totalLine} fill="none" stroke="#6366f1" strokeWidth="3" strokeLinecap="round" /> : null}
        {rsLine ? <path d={rsLine} fill="none" stroke="#10b981" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="5 4" /> : null}

        {points.map((point, i) => {
          const x = xOf(i);
          const y = yOf(point.totalRevenue);
          const showLabel = i % labelStep === 0 || i === points.length - 1;
          const active = hover?.point.date === point.date;
          return (
            <g
              key={point.date}
              onMouseMove={(e) => setHover({ point, x: e.clientX, y: e.clientY })}
              onFocus={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setHover({ point, x: rect.left, y: rect.top });
              }}
            >
              <rect x={x - 14} y={padT} width="28" height={plotH} fill="transparent" />
              {active ? <line x1={x} x2={x} y1={padT} y2={padT + plotH} stroke="#c7d2fe" strokeWidth="1.5" /> : null}
              <circle cx={x} cy={y} r={active ? "6" : "3.5"} fill="#6366f1" stroke="#fff" strokeWidth="2" />
              {showLabel ? (
                <text x={x} y={height - 10} textAnchor="middle" fill="#94a3b8" fontSize="11">
                  {point.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>

      {hover ? (
        <div ref={tipRef} className="ho-chart-tip" role="tooltip">
          <p className="font-bold text-white">{hover.point.date}</p>
          <p className="mt-1 flex justify-between gap-4">
            <span className="text-[#c7d2fe]">Total</span>
            <span className="font-semibold">{formatRupee(hover.point.totalRevenue)}</span>
          </p>
          <p className="flex justify-between gap-4">
            <span className="text-[#cbd5e1]">Room &amp; extras</span>
            <span>{formatRupee(hover.point.roomRevenue)}</span>
          </p>
          <p className="flex justify-between gap-4">
            <span className="text-[#6ee7b7]">Room service</span>
            <span>{formatRupee(hover.point.roomServiceRevenue)}</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function PaymentSplitDonut({
  cash,
  upi,
  card,
}: {
  cash: number;
  upi: number;
  card: number;
}) {
  const total = cash + upi + card;
  const rows = [
    { key: "upi", label: "UPI", amount: upi, color: "#6366f1" },
    { key: "cash", label: "Cash", amount: cash, color: "#10b981" },
    { key: "card", label: "Card", amount: card, color: "#3b82f6" },
  ];
  const r = 52;
  const c = 2 * Math.PI * r;
  let acc = 0;

  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg width="136" height="136" viewBox="0 0 136 136" aria-label="Payment split chart">
        <circle cx="68" cy="68" r={r} fill="none" stroke="#eef1f7" strokeWidth="16" />
        {total > 0
          ? rows.map((row) => {
              const len = (row.amount / total) * c;
              const offset = acc;
              acc += len;
              return len > 0 ? (
                <circle
                  key={row.key}
                  cx="68"
                  cy="68"
                  r={r}
                  fill="none"
                  stroke={row.color}
                  strokeWidth="16"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 68 68)"
                />
              ) : null;
            })
          : null}
        <text x="68" y="64" textAnchor="middle" fill="#13162b" fontSize="14" fontWeight="700">
          {total > 0 ? formatRupee(total) : "₹0"}
        </text>
        <text x="68" y="81" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="600">
          COLLECTED
        </text>
      </svg>

      <ul className="min-w-[140px] flex-1 space-y-2.5 text-sm">
        {rows.map((row) => {
          const pct = total > 0 ? Math.round((row.amount / total) * 100) : 0;
          return (
            <li key={row.key}>
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span className="text-[#475569]">{row.label}</span>
                <span className="tabular-nums text-[#13162b]">
                  {formatRupee(row.amount)} ({pct}%)
                </span>
              </div>
              <progress className={`ho-pay-meter is-${row.key} mt-1`} max={100} value={pct} aria-label={`${row.label} share`} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function StatusMixDonut({ slices }: { slices: ExecutiveStatusSlice[] }) {
  const total = slices.reduce((s, item) => s + item.count, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let acc = 0;

  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg width="136" height="136" viewBox="0 0 136 136" aria-label="Order status chart">
        <circle cx="68" cy="68" r={r} fill="none" stroke="#eef1f7" strokeWidth="16" />
        {total > 0
          ? slices.map((slice) => {
              const len = (slice.count / total) * c;
              const offset = acc;
              acc += len;
              return len > 0 ? (
                <circle
                  key={slice.key}
                  cx="68"
                  cy="68"
                  r={r}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="16"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 68 68)"
                />
              ) : null;
            })
          : null}
        <text x="68" y="65" textAnchor="middle" fill="#13162b" fontSize="20" fontWeight="700">
          {total}
        </text>
        <text x="68" y="82" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="600">
          TODAY
        </text>
      </svg>

      <ul className="min-w-[140px] flex-1 space-y-2 text-xs font-semibold text-[#475569]">
        {slices.map((slice) => {
          const pct = total > 0 ? Math.round((slice.count / total) * 100) : 0;
          return (
            <li key={slice.key} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <circle cx="5" cy="5" r="5" fill={slice.color} />
                </svg>
                {slice.label}
              </span>
              <span className="tabular-nums text-[#13162b]">
                {slice.count} ({pct}%)
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PeakHourBars({ points }: { points: { label: string; value: number }[] }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const width = 560;
  const height = 165;
  const padB = 24;
  const plotH = height - padB - 12;
  const barW = width / Math.max(1, points.length);

  return (
    <div className="ho-chart-box">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[165px] w-full min-w-[460px]" role="img" aria-label="Peak kitchen hours">
        {points.map((p, i) => {
          const isPeak = p.value === max && p.value > 0;
          const h = p.value > 0 ? Math.max(8, Math.round((p.value / max) * plotH)) : 4;
          const x = i * barW + 3;
          const y = 12 + plotH - h;
          return (
            <g key={i}>
              <rect
                x={x}
                y={y}
                width={Math.max(4, barW - 6)}
                height={h}
                rx="4"
                fill={p.value === 0 ? "#eef1f7" : isPeak ? "#10b981" : "#6366f1"}
              >
                <title>{`${p.value} order(s)`}</title>
              </rect>
              {p.label ? (
                <text x={x + Math.max(4, barW - 6) / 2} y={height - 6} textAnchor="middle" fill="#94a3b8" fontSize="10">
                  {p.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
