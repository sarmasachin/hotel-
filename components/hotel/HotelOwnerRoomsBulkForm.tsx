"use client";

import { hotelRoomTypeOptions, type HotelRoomType } from "@/lib/demo-hotel";

export function HotelOwnerRoomsBulkForm({
  busy,
  onCancel,
  onSubmit,
}: {
  busy: boolean;
  onCancel: () => void;
  onSubmit: (payload: { from: string; to: string; roomType: HotelRoomType; floor: string }) => void;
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
          from: String(data.get("from") || ""),
          to: String(data.get("to") || ""),
          roomType,
          floor: String(data.get("floor") || ""),
        });
      }}
    >
      <p className="text-sm font-semibold text-[#1f2430]">Bulk add rooms</p>
      <p className="mt-1 text-xs text-[#8b93a7]">Create a number range, for example 101 to 120. Existing numbers are skipped.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-4">
        <label className="block text-xs font-medium text-[#5d6578]">
          From
          <input name="from" required inputMode="numeric" placeholder="101" className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          To
          <input name="to" required inputMode="numeric" placeholder="120" className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm" />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Room type
          <select name="roomType" defaultValue="Standard" className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm">
            {hotelRoomTypeOptions.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Floor
          <input name="floor" maxLength={20} placeholder="Optional" className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm" />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="ho-btn">
          {busy ? "Adding…" : "Add rooms"}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="ho-btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}
