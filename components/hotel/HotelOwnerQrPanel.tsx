"use client";

import { useState } from "react";
import { OwnerQr } from "@/components/owner/OwnerQr";

type HotelRoom = {
  roomLabel: string;
  roomType?: string;
  roomToken: string;
  guestNameMasked: string;
  wifiName: string;
  qrPath: string;
};

type RegenResult = {
  roomLabel: string;
  newToken: string;
  wifiName: string;
  wifiPassword: string;
  qrPath: string;
  unlocksRevoked: number;
};

export function HotelOwnerQrPanel({
  slug,
  rooms,
  origin,
  onChanged,
}: {
  slug: string;
  rooms: HotelRoom[];
  origin: string;
  onChanged: () => void;
}) {
  const [busyToken, setBusyToken] = useState("");
  const [error, setError] = useState("");
  const [lastRegen, setLastRegen] = useState<RegenResult | null>(null);

  async function regenerate(room: HotelRoom) {
    if (busyToken) return;
    const ok = window.confirm(
      `Regenerate QR for ${room.roomLabel}? Old door sticker stops working and Wi‑Fi password rotates.`,
    );
    if (!ok) return;
    setBusyToken(room.roomToken);
    setError("");
    setLastRegen(null);
    try {
      const response = await fetch("/api/hotel-owner/regenerate", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, token: room.roomToken }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
      } & Partial<RegenResult>;
      if (!response.ok || !data.ok || !data.newToken || !data.qrPath) {
        setError(data.error || "Could not regenerate room QR.");
      } else {
        setLastRegen({
          roomLabel: data.roomLabel || room.roomLabel,
          newToken: data.newToken,
          wifiName: data.wifiName || "",
          wifiPassword: data.wifiPassword || "",
          qrPath: data.qrPath,
          unlocksRevoked: Number(data.unlocksRevoked || 0),
        });
        onChanged();
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyToken("");
    }
  }

  return (
    <div className="mt-6 space-y-4">
      {error ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}
      {lastRegen ? (
        <section className="rounded-3xl border border-emerald-200 bg-emerald-50 px-5 py-5 text-sm text-emerald-950">
          <p className="font-semibold">New QR ready for {lastRegen.roomLabel}</p>
          <p className="mt-1">
            Wi‑Fi: {lastRegen.wifiName} · {lastRegen.wifiPassword}
          </p>
          <p className="mt-1">Unlocks revoked: {lastRegen.unlocksRevoked}</p>
          <p className="mt-2 text-emerald-800">Print and replace the door sticker. Old QR is dead.</p>
        </section>
      ) : null}

      <section className="ha-surface px-5 py-5 sm:px-6">
        <h2 className="ha-display text-2xl tracking-tight">Room QR codes</h2>
        <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
          Forever door QR per room. Regenerate only if a sticker leaks or is copied.
        </p>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {rooms.map((room) => {
            const href = origin ? `${origin}${room.qrPath}` : room.qrPath;
            return (
              <li key={room.roomToken} className="rounded-2xl border border-neutral-200 px-4 py-4">
                <p className="font-semibold">{room.roomLabel}</p>
                <p className="mt-1 text-xs text-neutral-500">
                  {room.roomType ? `${room.roomType} · ` : ""}Guest {room.guestNameMasked}
                </p>
                <div className="mt-3 flex justify-center">
                  <OwnerQr value={href} label={`Room QR for ${room.roomLabel}`} size={148} />
                </div>
                <button
                  type="button"
                  disabled={busyToken === room.roomToken}
                  onClick={() => void regenerate(room)}
                  className="mt-4 h-11 w-full rounded-full border border-neutral-300 text-sm font-semibold disabled:opacity-60"
                >
                  {busyToken === room.roomToken ? "Regenerating…" : "Regenerate QR"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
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
