"use client";

import type { OwnerPoint, OwnerStatusSlice } from "@/lib/owner-reports";
import { formatRupee } from "@/lib/format-rupee";

export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const width = 92;
  const height = 36;
  const max = Math.max(1, ...values);
  const points = values
    .map((value, index) => {
      const x = values.length <= 1 ? width / 2 : (index / (values.length - 1)) * width;
      const y = height - 4 - (value / max) * (height - 8);
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" points={points} />
    </svg>
  );
}

export function SalesLineChart({ points, valuePrefix = "₹" }: { points: OwnerPoint[]; valuePrefix?: string }) {
  const width = 640;
  const height = 230;
  const padX = 36;
  const padY = 24;
  const peak = Math.max(0, ...points.map((point) => point.value));
  const max = peak === 0 ? 1 : peak;
  const coords = points.map((point, index) => {
    const x = padX + (index * (width - padX * 2)) / Math.max(1, points.length - 1);
    const y = height - padY - (peak === 0 ? 0 : (point.value / max) * (height - padY * 2));
    return { ...point, x, y };
  });
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" ");
  const area = `${line} L${coords[coords.length - 1]?.x ?? padX} ${height - padY} L${coords[0]?.x ?? padX} ${height - padY} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-[230px] w-full" role="img" aria-label="Sales overview chart">
      {[0, 0.25, 0.5, 0.75, 1].map((step) => {
        const y = height - padY - step * (height - padY * 2);
        return (
          <g key={step}>
            <line x1={padX} x2={width - padX} y1={y} y2={y} stroke="#eef0f6" />
            <text x={4} y={y + 4} fill="#9aa3b5" fontSize="11">
              {valuePrefix ? formatRupee(Math.round(peak * step)) : String(Math.round(peak * step))}
            </text>
          </g>
        );
      })}
      <path d={area} fill="rgba(124, 92, 252, 0.12)" />
      <path d={line} fill="none" stroke="#7c5cfc" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {coords.map((point) => (
        <circle key={point.label} cx={point.x} cy={point.y} r="4" fill="#7c5cfc" />
      ))}
      {coords.map((point) => (
        <text key={`${point.label}-x`} x={point.x} y={height - 4} textAnchor="middle" fill="#9aa3b5" fontSize="11">
          {point.label}
        </text>
      ))}
      {last ? (
        <g>
          <rect x={Math.min(width - 132, Math.max(8, last.x - 58))} y={Math.max(8, last.y - 46)} width="116" height="36" rx="8" fill="#1f2430" />
          <text x={Math.min(width - 74, Math.max(66, last.x))} y={Math.max(24, last.y - 30)} textAnchor="middle" fill="#fff" fontSize="11">
            {last.label}
          </text>
          <text x={Math.min(width - 74, Math.max(66, last.x))} y={Math.max(38, last.y - 16)} textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">
            {valuePrefix ? formatRupee(last.value) : String(last.value)}
          </text>
        </g>
      ) : null}
    </svg>
  );
}

export function CountLineChart({ points }: { points: OwnerPoint[] }) {
  return <SalesLineChart points={points} valuePrefix="" />;
}

export function PeakBars({ points }: { points: OwnerPoint[] }) {
  const peak = Math.max(0, ...points.map((point) => point.value));
  const top = points.reduce((best, point) => (point.value > best.value ? point : best), points[0] || { label: "", value: 0 });
  return (
    <div>
      {top.value > 0 ? (
        <p className="mb-2 text-right text-xs font-semibold text-[#7c5cfc]">
          Peak {top.value} {top.value === 1 ? "order" : "orders"}
        </p>
      ) : null}
      <div className="flex h-40 items-end gap-1">
        {points.map((point, index) => (
          <div key={`${point.label}-${index}`} className="flex h-full flex-1 flex-col items-center justify-end">
            <div
              className="w-full rounded-t-md bg-[#7c5cfc]"
              style={{ height: `${peak === 0 ? 0 : Math.max(point.value > 0 ? 8 : 0, Math.round((point.value / peak) * 100))}%` }}
              title={`${point.value} orders`}
            />
            <span className="mt-1 h-4 text-[10px] text-[#8b93a7]">{point.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShareDonut({
  slices,
  total,
  caption,
}: {
  slices: { key: string; label: string; count: number; pct: number; color: string }[];
  total: number;
  caption: string;
}) {
  return (
    <StatusDonut
      slices={slices.map((slice) => ({
        key: slice.key as OwnerStatusSlice["key"],
        label: `${slice.label} ${slice.pct}%`,
        count: slice.count,
        color: slice.color,
      }))}
      total={total}
      caption={caption}
    />
  );
}

export function StatusDonut({
  slices,
  total,
  caption = "Total Orders",
}: {
  slices: OwnerStatusSlice[];
  total: number;
  caption?: string;
}) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const lengths = slices.map((slice) => (total === 0 ? 0 : (slice.count / total) * circumference));
  return (
    <div className="flex items-center gap-5">
      <svg width="148" height="148" viewBox="0 0 148 148" aria-label="Order status">
        <circle cx="74" cy="74" r={radius} fill="none" stroke="#f1f2f7" strokeWidth="16" />
        {slices.map((slice, index) => {
          const length = lengths[index] || 0;
          const offset = lengths.slice(0, index).reduce((sum, value) => sum + value, 0);
          return (
            <circle
              key={slice.key}
              cx="74"
              cy="74"
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth="16"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 74 74)"
            />
          );
        })}
        <text x="74" y="70" textAnchor="middle" fill="#1f2430" fontSize="26" fontWeight="700">
          {total}
        </text>
        <text x="74" y="90" textAnchor="middle" fill="#8b93a7" fontSize="11">
          {caption}
        </text>
      </svg>
      <ul className="space-y-2 text-sm">
        {slices.map((slice) => (
          <li key={slice.key} className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-2 text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: slice.color }} />
              {slice.label}
            </span>
            <span className="font-semibold text-slate-800">{slice.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
