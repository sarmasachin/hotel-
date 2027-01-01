"use client";

import { encode } from "uqr";
import { getStayPhase } from "@/lib/hotel-stay";

export type QrHotelRoom = {
  roomLabel: string;
  roomType?: string;
  roomToken: string;
  guestNameMasked: string;
  wifiName: string;
  qrPath: string;
  qrPaused?: boolean;
  checkInAt?: string;
  checkOutAt?: string;
};

function PureQrSvg({ value, label }: { value: string; label: string }) {
  const qr = encode(value, { ecc: "M", border: 2 });
  return (
    <svg
      width={148}
      height={148}
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      role="img"
      aria-label={label}
      className="mx-auto h-[148px] w-[148px] rounded-xl bg-white"
    >
      <rect width={qr.size} height={qr.size} fill="#ffffff" />
      {qr.data.flatMap((row, y) =>
        row.flatMap((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#13162b" /> : [])),
      )}
    </svg>
  );
}

export function QrBrandingFooter({ hotelName, hint }: { hotelName: string; hint: string }) {
  return (
    <div className="mt-3 w-full border-t border-dashed border-[#dde3ef] pt-3 text-center">
      <p className="truncate text-xs font-bold tracking-tight text-[#13162b]">{hotelName || "Hotel"}</p>
      <p className="mt-0.5 text-[10.5px] leading-snug text-[#64748b]">{hint}</p>
      <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#eadcc2] bg-[#faf8f4] px-2.5 py-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/qormenu-mark.svg" alt="" width={16} height={16} className="h-4 w-4 rounded-[4px]" />
        <span className="text-[10px] font-semibold tracking-[0.03em] text-[#4a3b24]">
          Powered by <strong className="font-bold text-[#1a1612]">QorMenu</strong>
        </span>
      </div>
    </div>
  );
}

export function HotelOwnerRoomQrCard({
  room,
  brandName,
  href,
  copied,
  busy,
  onCopy,
  onPrint,
  onTogglePause,
  onRegenerate,
}: {
  room: QrHotelRoom;
  brandName: string;
  href: string;
  copied: boolean;
  busy: boolean;
  onCopy: () => void;
  onPrint: () => void;
  onTogglePause: () => void;
  onRegenerate: () => void;
}) {
  const occupied = Boolean(
    room.checkInAt &&
      room.checkOutAt &&
      getStayPhase({ checkInAt: room.checkInAt, checkOutAt: room.checkOutAt }) === "active",
  );
  const paused = room.qrPaused === true;

  return (
    <li
      className={`overflow-hidden rounded-2xl border bg-[#fbfcfe] shadow-[0_6px_18px_rgba(19,22,43,0.04)] transition ${
        paused ? "border-amber-200" : "border-[#e8ecf4]"
      }`}
    >
      <div className="h-1.5 bg-gradient-to-r from-[#13162b] via-[#342370] to-[#b0894f]" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#13162b]">{room.roomLabel}</p>
            <p className="mt-0.5 text-[11px] font-medium text-[#64748b]">
              {room.roomType || "Guest room"} · {occupied ? "Occupied" : "Vacant"}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              paused ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {paused ? "Paused" : "Active"}
          </span>
        </div>

        <div className={`mt-3 rounded-2xl bg-white p-3.5 ring-1 ring-[#eef1f7] ${paused ? "opacity-60" : ""}`}>
          <div id={`hotel-qr-${room.roomToken}`} className="flex justify-center">
            <PureQrSvg value={href} label={`Room QR for ${room.roomLabel}`} />
          </div>
          <QrBrandingFooter hotelName={brandName} hint="Scan for Wi-Fi, room service & requests" />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onCopy}
            className="flex-1 rounded-lg bg-[#13162b] py-1.5 text-[11px] font-semibold text-white hover:bg-[#1f2544]"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-lg border border-[#dbe2ee] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#334155] hover:bg-[#f1f5f9]"
          >
            Preview ↗
          </a>
          <button
            type="button"
            onClick={onPrint}
            className="rounded-lg border border-[#dbe2ee] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] hover:bg-[#f1f5f9]"
          >
            Print
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onTogglePause}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-60 ${
              paused
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
            }`}
          >
            {busy ? "…" : paused ? "Enable" : "Pause"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onRegenerate}
            className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
          >
            Regenerate
          </button>
        </div>
      </div>
    </li>
  );
}
