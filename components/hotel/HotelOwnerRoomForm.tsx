"use client";

import { hotelRoomTypeOptions, type HotelRoomType } from "@/lib/demo-hotel";
import { hotelBedTypeOptions } from "@/lib/hotel-room-fields";
import { HotelOwnerRoomPhoto } from "@/components/hotel/HotelOwnerRoomPhoto";
import type { OwnerRoom, RoomFormPayload } from "@/components/hotel/HotelOwnerRoomsPanelParts";

export function HotelOwnerRoomForm({
  busy,
  initial,
  submitLabel,
  lockType = false,
  lockRate = false,
  lockStatus = false,
  onCancel,
  onSubmit,
  onPickPhoto,
  onClearPhoto,
}: {
  busy: boolean;
  initial?: OwnerRoom;
  submitLabel: string;
  lockType?: boolean;
  lockRate?: boolean;
  lockStatus?: boolean;
  onCancel: () => void;
  onSubmit: (payload: RoomFormPayload) => void;
  onPickPhoto?: (file: File) => void;
  onClearPhoto?: () => void;
}) {
  return (
    <form
      className="ho-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        const roomType = String(data.get("roomType") || "Standard") as HotelRoomType;
        if (!hotelRoomTypeOptions.includes(roomType)) return;
        onSubmit({
          room: String(data.get("room") || ""),
          roomLabel: String(data.get("roomLabel") || ""),
          roomType,
          floor: String(data.get("floor") || ""),
          maxGuests: String(data.get("maxGuests") || "2"),
          bedType: String(data.get("bedType") || ""),
          roomStatus: String(data.get("roomStatus") || "available"),
          nightlyRate: String(data.get("nightlyRate") || ""),
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-xs font-medium text-[#5d6578]">
          Room number
          <input name="room" required maxLength={8} defaultValue={initial?.room || ""} placeholder="e.g. 206" className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Label
          <input name="roomLabel" maxLength={40} defaultValue={initial?.roomLabel || ""} placeholder="Room 206 (optional)" className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Room type
          {lockType ? <input type="hidden" name="roomType" value={initial?.roomType || "Standard"} /> : null}
          <select name={lockType ? undefined : "roomType"} required={!lockType} disabled={lockType} defaultValue={initial?.roomType || "Standard"} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm disabled:bg-[#f4f6fb]">
            {hotelRoomTypeOptions.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          {lockType ? <span className="mt-1 block text-[11px] text-[#8b93a7]">Type stays locked while the room is occupied.</span> : null}
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Floor
          <input name="floor" maxLength={20} defaultValue={initial?.floor || ""} placeholder="Optional" className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Max guests
          <input name="maxGuests" type="number" min={1} max={2} defaultValue={initial?.maxGuests ? Math.min(2, initial.maxGuests) : 2} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Bed type
          <select name="bedType" defaultValue={initial?.bedType || ""} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm">
            <option value="">Not set</option>
            {hotelBedTypeOptions.map((bed) => (
              <option key={bed} value={bed}>
                {bed}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Nightly rate
          {lockRate ? <input type="hidden" name="nightlyRate" value={initial?.nightlyRate ? String(initial.nightlyRate) : ""} /> : null}
          <input
            name={lockRate ? undefined : "nightlyRate"}
            type="number"
            min={500}
            max={200000}
            disabled={lockRate}
            defaultValue={initial?.nightlyRate ? String(initial.nightlyRate) : ""}
            placeholder={initial?.effectiveRate ? `Type rate ₹${initial.effectiveRate}` : "Type rate"}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm disabled:bg-[#f4f6fb]"
          />
          {lockRate ? <span className="mt-1 block text-[11px] text-[#8b93a7]">Rate stays locked while the room is occupied.</span> : <span className="mt-1 block text-[11px] text-[#8b93a7]">Leave blank to use the type rate.</span>}
        </label>
        {initial ? (
          <label className="block text-xs font-medium text-[#5d6578]">
            Room status
            {lockStatus ? <input type="hidden" name="roomStatus" value={initial.roomStatus || "available"} /> : null}
            <select name={lockStatus ? undefined : "roomStatus"} disabled={lockStatus} defaultValue={initial.roomStatus || "available"} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm disabled:bg-[#f4f6fb]">
              <option value="available">Available</option>
              <option value="out_of_order">Out of order</option>
            </select>
            {lockStatus ? <span className="mt-1 block text-[11px] text-[#8b93a7]">Check out or clear the booking before marking out of order.</span> : null}
          </label>
        ) : (
          <input type="hidden" name="roomStatus" value="available" />
        )}
      </div>
      {initial && onPickPhoto && onClearPhoto ? (
        <div className="mt-3">
          <HotelOwnerRoomPhoto photoUrl={initial.photoUrl} label={initial.roomLabel} busy={busy} onPick={onPickPhoto} onClear={onClearPhoto} />
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="ho-btn">
          {busy ? "Saving…" : submitLabel}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="ho-btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}
