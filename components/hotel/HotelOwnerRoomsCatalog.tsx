"use client";

import { useState } from "react";
import { formatHotelRupee } from "@/lib/demo-hotel";
import { getStayPhase } from "@/lib/hotel-stay";
import { housekeepingStatuses, type HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { formatHotelRoomStatus, roomIsOutOfOrder } from "@/lib/hotel-room-fields";
import { HotelOwnerRoomForm } from "@/components/hotel/HotelOwnerRoomForm";
import { roomMetaLine, type OwnerRoom, type RoomFormPayload } from "@/components/hotel/HotelOwnerRoomsPanelParts";
import { HoPill, HousekeepingPill, stayTone } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";

function stayLabel(room: OwnerRoom) {
  if (roomIsOutOfOrder(room)) return "Out of order";
  return getStayPhase(room) === "active" ? "Occupied" : "Vacant";
}

export function HotelOwnerRoomsCatalog({
  rooms,
  origin,
  upcoming,
  busyToken,
  editingToken,
  onEdit,
  onCancelEdit,
  onSave,
  onDelete,
  onHousekeeping,
  onPickPhoto,
  onClearPhoto,
}: {
  rooms: OwnerRoom[];
  origin: string;
  upcoming: Record<string, string>;
  busyToken: string;
  editingToken: string | null;
  onEdit: (token: string) => void;
  onCancelEdit: () => void;
  onSave: (token: string, payload: RoomFormPayload) => void;
  onDelete: (room: OwnerRoom) => void;
  onHousekeeping: (token: string, status: HousekeepingStatus) => void;
  onPickPhoto: (token: string, file: File) => void;
  onClearPhoto: (token: string) => void;
}) {
  const [copiedToken, setCopiedToken] = useState("");
  const editingRoom = editingToken ? rooms.find((room) => room.roomToken === editingToken) : undefined;
  const pager = usePagination(rooms, 12, "rooms");

  async function copyLink(room: OwnerRoom) {
    const href = origin ? `${origin}${room.qrPath}` : room.qrPath;
    try {
      await navigator.clipboard.writeText(href);
      setCopiedToken(room.roomToken);
      window.setTimeout(() => setCopiedToken(""), 1600);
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

  function housekeepingSelect(room: OwnerRoom) {
    return (
      <select
        value={room.housekeeping || "ready"}
        disabled={busyToken === room.roomToken}
        onChange={(event) => onHousekeeping(room.roomToken, event.target.value as HousekeepingStatus)}
        className="h-9 rounded-xl border border-[#eceef5] bg-white px-2 text-xs"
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
    <section className="ho-card p-5">
      {editingRoom ? <div className="mb-4">{editForm(editingRoom)}</div> : null}
      <ul className="space-y-3 lg:hidden">
        {pager.paged.map((room) => {
          const occupied = getStayPhase(room) === "active";
          if (editingToken === room.roomToken) return null;
          return (
            <li key={room.roomToken} className="rounded-xl border border-[#eceef5] px-3 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  {room.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={room.photoUrl} alt="" className="h-14 w-14 rounded-xl object-cover" />
                  ) : (
                    <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#f4f6fb] text-[11px] text-[#8b93a7]">No photo</span>
                  )}
                  <div>
                    <p className="font-semibold">{room.roomLabel}</p>
                    <p className="text-xs text-[#8b93a7]">{roomMetaLine(room)}</p>
                    <p className="mt-1 text-xs text-[#8b93a7]">Wi‑Fi {room.wifiName || "—"}</p>
                    <p className="text-xs text-[#8b93a7]">{formatHotelRupee(room.effectiveRate || 0)} / night</p>
                    {upcoming[room.roomToken] ? <p className="text-xs text-[#5d6578]">{upcoming[room.roomToken]}</p> : null}
                  </div>
                </div>
                <HoPill tone={roomIsOutOfOrder(room) ? "warn" : stayTone(occupied)}>{stayLabel(room)}</HoPill>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <HousekeepingPill status={room.housekeeping} />
                {housekeepingSelect(room)}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => void copyLink(room)} className="ho-btn-ghost ho-btn-sm">
                  {copiedToken === room.roomToken ? "Link copied" : "Copy QR link"}
                </button>
                <button type="button" disabled={!!busyToken} onClick={() => onEdit(room.roomToken)} className="ho-btn-ghost ho-btn-sm">
                  Edit
                </button>
                <button type="button" disabled={busyToken === room.roomToken} onClick={() => onDelete(room)} className="ho-btn-danger ho-btn-sm">
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="hidden overflow-x-auto lg:block">
        <table className="ho-table min-w-[980px]">
          <thead>
            <tr>
              <th>Room</th>
              <th>Details</th>
              <th>Stay</th>
              <th>Housekeeping</th>
              <th>Door QR</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pager.paged.map((room) => {
              const occupied = getStayPhase(room) === "active";
              if (editingToken === room.roomToken) return null;
              return (
                <tr key={room.roomToken}>
                  <td>
                    <div className="flex items-center gap-3">
                      {room.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={room.photoUrl} alt="" className="h-11 w-11 rounded-xl object-cover" />
                      ) : null}
                      <div>
                        <p className="font-semibold">{room.roomLabel}</p>
                        <p className="text-xs text-[#8b93a7]">#{room.room}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <p>{room.roomType}{room.floor ? ` · Floor ${room.floor}` : ""}</p>
                    <p className="text-xs text-[#8b93a7]">
                      Wi‑Fi {room.wifiName || "—"}
                      {room.bedType ? ` · ${room.bedType}` : ""}
                      {room.maxGuests ? ` · Max ${room.maxGuests}` : ""}
                    </p>
                    <p className="text-xs text-[#8b93a7]">{formatHotelRupee(room.effectiveRate || 0)} / night</p>
                  </td>
                  <td>
                    <HoPill tone={roomIsOutOfOrder(room) ? "warn" : stayTone(occupied)}>{stayLabel(room)}</HoPill>
                    {upcoming[room.roomToken] ? <p className="mt-1 text-xs text-[#5d6578]">{upcoming[room.roomToken]}</p> : null}
                    <p className="mt-1 text-[11px] text-[#8b93a7]">{formatHotelRoomStatus(room.roomStatus)}</p>
                  </td>
                  <td>
                    <div className="flex flex-col gap-2">
                      <HousekeepingPill status={room.housekeeping} />
                      {housekeepingSelect(room)}
                    </div>
                  </td>
                  <td>
                    <button type="button" onClick={() => void copyLink(room)} className="ho-btn-ghost ho-btn-sm">
                      {copiedToken === room.roomToken ? "Copied" : "Copy link"}
                    </button>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={!!busyToken} onClick={() => onEdit(room.roomToken)} className="ho-btn-ghost ho-btn-sm">
                        Edit
                      </button>
                      <button type="button" disabled={busyToken === room.roomToken} onClick={() => onDelete(room)} className="ho-btn-danger ho-btn-sm">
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
