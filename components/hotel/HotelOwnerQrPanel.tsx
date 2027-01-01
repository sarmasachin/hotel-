"use client";

import { useState } from "react";
import { HotelOwnerRestaurantQr } from "@/components/hotel/HotelOwnerRestaurantQr";
import {
  HotelOwnerRoomQrCard,
  QrBrandingFooter,
  type QrHotelRoom as HotelRoom,
} from "@/components/hotel/HotelOwnerRoomQrCard";
import { downloadHotelRoomQrs, printHotelRoomQrsWhenReady, type PrintableQrCard } from "@/components/hotel/HotelOwnerQrPrint";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
import { HoConfirmModal } from "@/components/hotel/HoConfirmModal";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export { QrBrandingFooter };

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
  hotelName,
  rooms,
  origin,
  onChanged,
}: {
  slug: string;
  hotelName?: string;
  rooms: HotelRoom[];
  origin: string;
  onChanged: () => void;
}) {
  const [mode, setMode] = useState<"rooms" | "restaurant">("rooms");
  const [busyToken, setBusyToken] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copiedToken, setCopiedToken] = useState("");
  const [regenTarget, setRegenTarget] = useState<HotelRoom | null>(null);
  const [lastRegen, setLastRegen] = useState<RegenResult | null>(null);
  const brandName = hotelName?.trim() || "Hotel";
  const pager = usePagination(rooms, 9, slug);

  function buildCard(room: HotelRoom): PrintableQrCard {
    return {
      roomLabel: room.roomLabel,
      roomType: room.roomType || "Guest room",
      roomToken: room.roomToken,
      href: origin ? `${origin}${room.qrPath}` : room.qrPath,
      hotelName: brandName,
      kicker: "DOOR ACCESS",
      scanHint: "Scan for Wi-Fi, room service & requests",
    };
  }

  async function copyLink(room: HotelRoom, href: string) {
    try {
      await navigator.clipboard.writeText(href);
      setCopiedToken(room.roomToken);
      window.setTimeout(() => setCopiedToken(""), 1600);
    } catch {
      setCopiedToken("");
    }
  }

  async function togglePause(room: HotelRoom) {
    if (busyToken) return;
    const nextPaused = !room.qrPaused;
    setBusyToken(room.roomToken);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/hotel-owner/room-qr", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, token: room.roomToken, qrPaused: nextPaused }),
      });
      const data = await safeReadJson<{ qrPaused?: boolean; unlocksRevoked?: number }>(response);
      if (!response.ok || !data?.ok) {
        setError(responseError(response, data, "Couldn't update room QR status. Please try again."));
      } else {
        setNotice(
          nextPaused
            ? `${room.roomLabel} QR paused.${data.unlocksRevoked ? ` (${data.unlocksRevoked} active unlock revoked.)` : ""}`
            : `${room.roomLabel} QR enabled and ready to scan.`,
        );
        onChanged();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  async function regenerate(room: HotelRoom) {
    if (busyToken) return;
    setBusyToken(room.roomToken);
    setError("");
    setNotice("");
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
        setRegenTarget(null);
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
        <div className="space-y-5">
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#13162b] via-[#1c2142] to-[#342370] p-6 text-white shadow-[0_18px_46px_rgba(19,22,43,0.16)]">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#ddd6fe]">
                  Door access &amp; branded stay QR
                </span>
                <h3 className="mt-2.5 text-2xl font-bold tracking-tight">Room QR codes</h3>
                <p className="mt-1.5 text-sm text-slate-200/90">
                  Print-ready branded QR stickers for every guest room. Pause temporarily anytime, or regenerate permanently if a sticker leaks.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={rooms.length === 0}
                  onClick={() =>
                    printHotelRoomQrsWhenReady(
                      rooms.map(buildCard),
                      (ok) => {
                        if (!ok) setError("Please allow pop-ups in your browser to print QR cards.");
                      },
                      false,
                      `${brandName} — Room QR Codes`,
                    )
                  }
                  className="inline-flex h-10 items-center rounded-xl bg-white px-4 text-xs font-bold text-[#13162b] hover:bg-slate-100 disabled:opacity-50"
                >
                  Print all rooms
                </button>
                <button
                  type="button"
                  disabled={rooms.length === 0}
                  onClick={() => downloadHotelRoomQrs(rooms.map(buildCard), "room-qr-codes.html", `${brandName} — Room QR Codes`)}
                  className="inline-flex h-10 items-center rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-50"
                >
                  Download all
                </button>
              </div>
            </div>
          </section>

          {error ? <HoNotice tone="error">{error}</HoNotice> : null}
          {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}
          {lastRegen ? (
            <section className="ho-notice ho-notice-ok">
              <p className="font-semibold">New QR ready for {lastRegen.roomLabel}</p>
              <p className="mt-1">
                Wi‑Fi: {lastRegen.wifiName} · {lastRegen.wifiPassword}
              </p>
              <p className="mt-1">Unlocks revoked: {lastRegen.unlocksRevoked}</p>
              <p className="mt-2">Print and replace the door sticker. Old QR is permanently dead.</p>
            </section>
          ) : null}

          <section className="rounded-2xl border border-[#e8ecf4] bg-white p-5 shadow-[0_8px_24px_rgba(19,22,43,0.04)]">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h4 className="text-lg font-bold text-[#13162b]">Guest room QR cards ({rooms.length})</h4>
                <p className="mt-0.5 text-xs text-[#64748b]">Each card carries your hotel name and QorMenu emblem — ready for door stickers &amp; stands.</p>
              </div>
            </div>

            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pager.paged.map((room) => {
                const href = origin ? `${origin}${room.qrPath}` : room.qrPath;
                return (
                  <HotelOwnerRoomQrCard
                    key={room.roomToken}
                    room={room}
                    brandName={brandName}
                    href={href}
                    copied={copiedToken === room.roomToken}
                    busy={busyToken === room.roomToken}
                    onCopy={() => void copyLink(room, href)}
                    onPrint={() =>
                      printHotelRoomQrsWhenReady(
                        [buildCard(room)],
                        (ok) => {
                          if (!ok) setError("Please allow pop-ups in your browser to print QR cards.");
                        },
                        false,
                        `${brandName} — ${room.roomLabel}`,
                      )
                    }
                    onTogglePause={() => void togglePause(room)}
                    onRegenerate={() => setRegenTarget(room)}
                  />
                );
              })}
            </ul>
            <HoPagination
              page={pager.page}
              pageSize={pager.pageSize}
              total={pager.total}
              totalPages={pager.totalPages}
              pageSizeOptions={[9, 18, 36]}
              onPage={pager.setPage}
              onPageSize={pager.setPageSize}
              itemLabel="rooms"
            />
          </section>
          <HoConfirmModal
            open={Boolean(regenTarget)}
            title={`Regenerate QR for ${regenTarget?.roomLabel || "room"}?`}
            detail="A brand-new door QR token and Wi-Fi password will be generated immediately."
            warning="The old printed door sticker will stop working permanently and active unlocks will be revoked."
            confirmLabel="Regenerate QR"
            tone="danger"
            busy={Boolean(regenTarget && busyToken === regenTarget.roomToken)}
            onCancel={() => setRegenTarget(null)}
            onConfirm={() => {
              if (regenTarget) void regenerate(regenTarget);
            }}
          />
        </div>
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
