"use client";

import { encode } from "uqr";

export function OwnerQr({ value, label, size = 148 }: { value: string; label: string; size?: number }) {
  const qr = encode(value, { ecc: "M", border: 2 });
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      role="img"
      aria-label={label}
      className="mx-auto bg-white"
      style={{ width: size, height: size }}
    >
      <rect width={qr.size} height={qr.size} fill="#ffffff" />
      {qr.data.flatMap((row, y) =>
        row.flatMap((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#171717" /> : [])),
      )}
    </svg>
  );
}
