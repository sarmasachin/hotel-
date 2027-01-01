"use client";

import { useState } from "react";
import { formatHotelRupee } from "@/lib/demo-hotel";
import { getStayPhase } from "@/lib/hotel-stay";
import { housekeepingStatuses, type HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { formatHotelRoomStatus, roomIsOutOfOrder } from "@/lib/hotel-room-fields";
import { HotelOwnerRoomForm } from "@/components/hotel/HotelOwnerRoomForm";
import { type OwnerRoom, type RoomFormPayload } from "@/components/hotel/HotelOwnerRoomsPanelParts";
import type { RoomViewMode } from "@/components/hotel/HotelOwnerRoomsToolbar";
import { HoPill, HousekeepingPill, stayTone } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import { IconCheck, IconCopy } from "@/components/hotel/HotelOwnerGuestIcons";

function stayLabel(room: OwnerRoom) {
  if (roomIsOutOfOrder(room)) return "Out of order";
  return getStayPhase(room) === "active" ? "Occupied" : "Vacant";
}

function coverToneClass(room: OwnerRoom) {
  if (roomIsOutOfOrder(room)) return "ho-room-cover is-ooo";
  const t = (room.roomType || "").toLowerCase();
  if (t.includes("suite") || t.includes("premium")) return "ho-room-cover is-suite";
  if (t.includes("deluxe") || t.includes("family")) return "ho-room-cover is-deluxe";
  return "ho-room-cover";
}

export function HotelOwnerRoomsCatalog({
  rooms,
  origin,
  upcoming,
  busyToken,
  editingToken,
  viewMode = "cards",
  onEdit,
  onCancelEdit,
  onSave,
  onDelete,
  onHousekeeping,
  onPickPhoto,
  onClearPhoto,
  onCopied,
}: {
  rooms: OwnerRoom[];
  origin: string;
  upcoming: Record<string, string>;
  busyToken: string;
  editingToken: string | null;
  viewMode?: RoomViewMode;
  onEdit: (token: string) => void;
  onCancelEdit: () => void;
  onSave: (token: string, payload: RoomFormPayload) => void;
  onDelete: (room: OwnerRoom) => void;
  onHousekeeping: (token: string, status: HousekeepingStatus) => void;
  onPickPhoto: (token: string, file: File) => void;
  onClearPhoto: (token: string) => void;
  onCopied?: (msg: string) => void;
}) {
  const [copiedToken, setCopiedToken] = useState("");
  const editingRoom = editingToken ? rooms.find((room) => room.roomToken === editingToken) : undefined;
  const pager = usePagination(rooms, 12, "rooms");

  async function copyLink(room: OwnerRoom) {
    const href = origin ? `${origin}${room.qrPath}` : room.qrPath;
    try {
      await navigator.clipboard.writeText(href);
      setCopiedToken(room.roomToken);
      onCopied?.(`${room.roomLabel} QR link copied`);
      window.setTimeout(() => setCopiedToken((prev) => (prev === room.roomToken ? "" : prev)), 1800);
    } catch {
      setCopiedToken("");
    }
  }

  function editForm(room: OwnerRoom) {
    const occupied = getStayPhase(room) === "active";
    return (
      <HotelOwnerRoomForm
        busy={busyToken === room.roomToken}
        initial={room}
        lockType={occupied}
        lockRate={occupied}
        lockStatus={occupied || Boolean(upcoming[room.roomToken])}
        submitLabel="Save room"
        onCancel={onCancelEdit}
        onSubmit={(payload) => onSave(room.roomToken, payload)}
        onPickPhoto={(file) => onPickPhoto(room.roomToken, file)}
        onClearPhoto={() => onClearPhoto(room.roomToken)}
      />
    );
  }

  function hkSelect(room: OwnerRoom) {
    return (
      <select
        value={room.housekeeping || "ready"}
        disabled={busyToken === room.roomToken}
        onChange={(event) => onHousekeeping(room.roomToken, event.target.value as HousekeepingStatus)}
        className="h-8 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-2.5 text-xs font-semibold text-[#334155] outline-none transition hover:border-[#c7d2fe] focus:border-[#6d5efc] focus:bg-white"
        aria-label={`Housekeeping for ${room.roomLabel}`}
      >
        {housekeepingStatuses.map((status) => (
          <option key={status} value={status}>
            {status === "dirty" ? "Dirty" : status === "cleaning" ? "Cleaning" : "Ready"}
          </option>
        ))}
      </select>
    );
  }

  return (
    <section className="space-y-4">
      {editingRoom ? (
        <div className="rounded-[22px] border border-[#c7d2fe] bg-white p-5 shadow-[0_14px_34px_rgba(109,94,252,0.1)]">
          {editForm(editingRoom)}
        </div>
      ) : null}

      {viewMode === "cards" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pager.paged.map((room) => {
            if (editingToken === room.roomToken) return null;
            const occupied = getStayPhase(room) === "active";
            const isOoo = roomIsOutOfOrder(room);
            const copied = copiedToken === room.roomToken;
            return (
              <article key={room.roomToken} className="ho-room-card">
                <div className={coverToneClass(room)}>
                  {room.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={room.photoUrl} alt={room.roomLabel} className="h-full w-full object-cover" />
                  ) : (
                    <>
                      <span className="ho-room-monogram" aria-hidden>{room.room}</span>
                      <div className="flex h-full flex-col justify-between p-4 text-white">
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-100">
                            {room.roomType}
                          </span>
                          <HoPill tone={isOoo ? "warn" : stayTone(occupied)}>{stayLabel(room)}</HoPill>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-300/80">
                            #{room.room}{room.floor ? ` · Floor ${room.floor}` : ""}
                          </p>
                          <p className="mt-0.5 text-lg font-bold tracking-tight text-white">{room.roomLabel}</p>
                        </div>
                      </div>
                    </>
                  )}
                  {room.photoUrl ? (
                    <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/55 to-transparent p-3.5">
                      <span className="rounded-full border border-white/25 bg-black/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
                        {room.roomType}
                      </span>
                      <HoPill tone={isOoo ? "warn" : stayTone(occupied)}>{stayLabel(room)}</HoPill>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col gap-3.5 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      {room.photoUrl ? (
                        <p className="text-base font-bold text-[#13162b]">{room.roomLabel}</p>
                      ) : null}
                      <p className="ho-room-rate-tag">
                        {formatHotelRupee(room.effectiveRate || 0)}
                        <span className="ml-1 font-sans text-xs font-semibold text-[#8b93a7]">/ night</span>
                      </p>
                    </div>
                    <HousekeepingPill status={room.housekeeping} />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {room.floor ? (
                      <span className="rounded-lg bg-[#f4f6fb] px-2.5 py-1 text-[11px] font-semibold text-[#334155]">
                        Floor {room.floor}
                      </span>
                    ) : null}
                    {room.bedType ? (
                      <span className="rounded-lg bg-[#f4f6fb] px-2.5 py-1 text-[11px] font-semibold text-[#334155]">
                        {room.bedType}
                      </span>
                    ) : null}
                    <span className="rounded-lg bg-[#f4f6fb] px-2.5 py-1 text-[11px] font-semibold text-[#334155]">
                      Max {room.maxGuests || 2} guests
                    </span>
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                      Wi-Fi: {room.wifiName || "—"}
                    </span>
                  </div>

                  {upcoming[room.roomToken] ? (
                    <p className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-1.5 text-[11px] font-semibold text-indigo-800">
                      {upcoming[room.roomToken]}
                    </p>
                  ) : null}

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#eef1f8] pt-3">
                    <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#8b93a7]">
                      Housekeeping
                    </span>
                    {hkSelect(room)}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyLink(room)}
                      className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition ${
                        copied
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-[#e2e8f0] bg-white text-[#1e293b] hover:border-[#c7d2fe] hover:bg-[#f8f7ff]"
                      }`}
                    >
                      {copied ? <IconCheck className="h-3.5 w-3.5" /> : <IconCopy className="h-3.5 w-3.5" />}
                      {copied ? "Copied!" : "Copy QR"}
                    </button>
                    <button
                      type="button"
                      disabled={!!busyToken}
                      onClick={() => onEdit(room.roomToken)}
                      className="inline-flex h-9 items-center justify-center rounded-xl border border-[#e2e8f0] bg-white px-3.5 text-xs font-bold text-[#334155] transition hover:bg-[#f8fafc] disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyToken === room.roomToken}
                      onClick={() => onDelete(room)}
                      className="inline-flex h-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="ho-rooms-table-wrap">
          <table className="ho-rooms-table w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e7ebf4]">
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">Rate / night</th>
                <th className="px-4 py-3">Stay</th>
                <th className="px-4 py-3">Housekeeping</th>
                <th className="px-4 py-3">Door QR</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f7]">
              {pager.paged.map((room) => {
                if (editingToken === room.roomToken) return null;
                const occupied = getStayPhase(room) === "active";
                const copied = copiedToken === room.roomToken;
                return (
                  <tr key={room.roomToken}>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        {room.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={room.photoUrl} alt="" className="h-11 w-11 rounded-xl object-cover" />
                        ) : (
                          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#13162b] text-xs font-extrabold text-white">
                            {room.room}
                          </span>
                        )}
                        <div>
                          <p className="font-bold text-[#13162b]">{room.roomLabel}</p>
                          <p className="text-[11px] font-medium text-[#8b93a7]">#{room.room}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-bold text-[#1e293b]">
                        {room.roomType}{room.floor ? ` · Floor ${room.floor}` : ""}
                      </p>
                      <p className="mt-0.5 text-[#8b93a7]">
                        Wi-Fi {room.wifiName || "—"}
                        {room.bedType ? ` · ${room.bedType}` : ""}
                        {room.maxGuests ? ` · Max ${room.maxGuests}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-[#13162b]">
                      {formatHotelRupee(room.effectiveRate || 0)}
                    </td>
                    <td className="px-4 py-3.5">
                      <HoPill tone={roomIsOutOfOrder(room) ? "warn" : stayTone(occupied)}>{stayLabel(room)}</HoPill>
                      {upcoming[room.roomToken] ? (
                        <p className="mt-1 text-[11px] font-medium text-indigo-700">{upcoming[room.roomToken]}</p>
                      ) : (
                        <p className="mt-1 text-[11px] text-[#8b93a7]">{formatHotelRoomStatus(room.roomStatus)}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1.5">
                        <HousekeepingPill status={room.housekeeping} />
                        {hkSelect(room)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => void copyLink(room)}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
                      >
                        {copied ? "Copied!" : "Copy link"}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          disabled={!!busyToken}
                          onClick={() => onEdit(room.roomToken)}
                          className="h-8 rounded-full border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busyToken === room.roomToken}
                          onClick={() => onDelete(room)}
                          className="h-8 rounded-full border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <HoPagination
        page={pager.page}
        pageSize={pager.pageSize}
        total={pager.total}
        totalPages={pager.totalPages}
        pageSizeOptions={[12, 24, 48]}
        onPage={pager.setPage}
        onPageSize={pager.setPageSize}
        itemLabel="rooms"
      />
    </section>
  );
}
