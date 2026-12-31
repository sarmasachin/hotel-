"use client";

import { useState } from "react";
import { OwnerQr } from "@/components/owner/OwnerQr";
import { HotelOwnerRestaurantQr } from "@/components/hotel/HotelOwnerRestaurantQr";
import { getStayPhase } from "@/lib/hotel-stay";
import { downloadHotelRoomQrs, printHotelRoomQrsWhenReady } from "@/components/hotel/HotelOwnerQrPrint";
import { HoNotice, HoPageHead, HoPill, stayTone } from "@/components/hotel/HotelOwnerUi";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type HotelRoom = {
  roomLabel: string;
  roomType?: string;
  roomToken: string;
  guestNameMasked: string;
  wifiName: string;
  qrPath: string;
  checkInAt?: string;
  checkOutAt?: string;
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
  const [mode, setMode] = useState<"rooms" | "restaurant">("rooms");
  const [busyToken, setBusyToken] = useState("");
  const [error, setError] = useState("");
  const [copiedToken, setCopiedToken] = useState("");
  const [lastRegen, setLastRegen] = useState<RegenResult | null>(null);

  async function copyLink(room: HotelRoom, href: string) {
    try {
      await navigator.clipboard.writeText(href);
      setCopiedToken(room.roomToken);
      window.setTimeout(() => setCopiedToken(""), 1600);
    } catch {
      setCopiedToken("");
    }
  }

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
      const data = await safeReadJson<Partial<RegenResult>>(response);
      if (!response.ok || !data?.ok || !data.newToken || !data.qrPath) {
        setError(responseError(response, data, "Couldn't create a new QR code for this room. Please try again."));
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
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-[#e8ecf4] bg-white p-1.5 shadow-[0_6px_18px_rgba(19,22,43,0.04)]" role="tablist" aria-label="QR code type">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "rooms"}
          onClick={() => setMode("rooms")}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            mode === "rooms" ? "bg-[#6d5efc] text-white shadow-[0_6px_14px_rgba(109,94,252,0.25)]" : "text-[#475569] hover:bg-[#f4f6fb]"
          }`}
        >
          Room QR Codes ({rooms.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "restaurant"}
          onClick={() => setMode("restaurant")}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            mode === "restaurant" ? "bg-[#6d5efc] text-white shadow-[0_6px_14px_rgba(109,94,252,0.25)]" : "text-[#475569] hover:bg-[#f4f6fb]"
          }`}
        >
          Restaurant &amp; Table QR
        </button>
      </div>

      {mode === "restaurant" ? (
        <HotelOwnerRestaurantQr slug={slug} origin={origin} />
      ) : (
        <>
      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {lastRegen ? (
        <section className="ho-notice ho-notice-ok">
          <p className="font-semibold">New QR ready for {lastRegen.roomLabel}</p>
          <p className="mt-1">
            Wi‑Fi: {lastRegen.wifiName} · {lastRegen.wifiPassword}
          </p>
          <p className="mt-1">Unlocks revoked: {lastRegen.unlocksRevoked}</p>
          <p className="mt-2">Print and replace the door sticker. Old QR is dead.</p>
        </section>
      ) : null}

      <HoPageHead
        eyebrow="Door access"
        title="Room QR codes"
        detail="Forever door QR per room. Regenerate only if a sticker leaks or is copied."
        meta={`${rooms.length} room${rooms.length === 1 ? "" : "s"} on this property`}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="ho-btn"
              onClick={() => {
                const cards = rooms.map((room) => ({
                  roomLabel: room.roomLabel,
                  roomType: room.roomType,
                  roomToken: room.roomToken,
                  href: origin ? `${origin}${room.qrPath}` : room.qrPath,
                }));
                printHotelRoomQrsWhenReady(cards, (ok) => {
                  if (!ok) setError("Your browser blocked the print window. Please allow pop-ups and try again.");
                });
              }}
            >
              Print all QR
            </button>
            <button
              type="button"
              className="ho-btn-ghost"
              onClick={() =>
                downloadHotelRoomQrs(
                  rooms.map((room) => ({
                    roomLabel: room.roomLabel,
                    roomType: room.roomType,
                    roomToken: room.roomToken,
                    href: origin ? `${origin}${room.qrPath}` : room.qrPath,
                  })),
                )
              }
            >
              Download all QR
            </button>
          </div>
        }
      />

      <ul className="grid gap-4 sm:grid-cols-2">
        {rooms.map((room) => {
          const href = origin ? `${origin}${room.qrPath}` : room.qrPath;
          const occupied = Boolean(room.checkInAt && room.checkOutAt && getStayPhase({ checkInAt: room.checkInAt, checkOutAt: room.checkOutAt }) === "active");
          return (
            <li key={room.roomToken} className="ho-qr-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base font-semibold">{room.roomLabel}</p>
                  <p className="mt-1 text-xs text-[#8b93a7]">{room.roomType || "Room"}</p>
                </div>
                <HoPill tone={stayTone(occupied)}>{occupied ? "Occupied" : "Vacant"}</HoPill>
              </div>
              <div id={`hotel-qr-${room.roomToken}`} className="mt-4 rounded-2xl bg-[#f7f8fc] px-3 py-4">
                <OwnerQr value={href} label={`Room QR for ${room.roomLabel}`} size={148} />
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => void copyLink(room, href)} className="ho-btn-ghost">
                  {copiedToken === room.roomToken ? "Link copied" : "Copy link"}
                </button>
                <button
                  type="button"
                  disabled={busyToken === room.roomToken}
                  onClick={() => void regenerate(room)}
                  className="ho-btn-ghost"
                >
                  {busyToken === room.roomToken ? "Regenerating…" : "Regenerate QR"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
        </>
      )}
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
