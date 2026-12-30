"use client";

import {
  formatHotelRupee,
  formatRoomServiceServes,
  roomServiceServesOptions,
  type RoomServiceCategory,
  type RoomServiceItem,
  type RoomServiceServes,
} from "@/lib/demo-hotel";
import { HotelOwnerMenuPhoto } from "@/components/hotel/HotelOwnerMenuPhoto";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

export type MenuItem = RoomServiceItem & { soldOut: boolean; serves: RoomServiceServes };

export function FilterChip({
  label,
  selected,
  onClick,
  count,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`h-9 shrink-0 rounded-full px-4 text-xs font-semibold ${
        selected ? "bg-[#7c5cfc] text-white" : "bg-[#f4f6fb] text-[#5d6578]"
      }`}
    >
      {label}
      <span className={`ml-1 ${selected ? "text-white/70" : "text-[#8b93a7]"}`}>{count}</span>
    </button>
  );
}

export function MenuItemForm({
  categories,
  busy,
  initial,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  categories: RoomServiceCategory[];
  busy: boolean;
  initial?: MenuItem;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (payload: {
    name: string;
    category: string;
    price: number;
    detail: string;
    serves: RoomServiceServes;
  }) => void;
}) {
  return (
    <form
      className="ho-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        const price = Number(data.get("price"));
        const serves = String(data.get("serves") || "1") as RoomServiceServes;
        if (!Number.isFinite(price) || price < 0) return;
        if (!["1", "2", "3", "group"].includes(serves)) return;
        onSubmit({
          name: String(data.get("name") || ""),
          category: String(data.get("category") || ""),
          price: Math.round(price),
          detail: String(data.get("detail") || ""),
          serves,
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-[#5d6578] sm:col-span-2">
          Item name
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={initial?.name || ""}
            placeholder="e.g. Masala Tea"
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Category
          <select
            name="category"
            required
            defaultValue={initial?.category || categories[0]}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Persons
          <select
            name="serves"
            required
            defaultValue={initial?.serves || "1"}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
          >
            {roomServiceServesOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Price (₹)
          <input
            name="price"
            type="number"
            required
            min={0}
            max={100000}
            step={1}
            defaultValue={initial?.price ?? 99}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-[#5d6578]">
          Detail (optional)
          <input
            name="detail"
            maxLength={120}
            defaultValue={initial?.detail || ""}
            placeholder="e.g. 2 pcs"
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy}
          className="ho-btn"
        >
          {busy ? "Saving…" : submitLabel}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="ho-btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}

export function MenuCatalog({
  groups,
  busyId,
  onSoldOut,
  onEdit,
  onDelete,
  onPhoto,
  onClearPhoto,
}: {
  groups: [string, MenuItem[]][];
  busyId: string;
  onSoldOut: (item: MenuItem) => void;
  onEdit: (item: MenuItem) => void;
  onDelete: (item: MenuItem) => void;
  onPhoto: (item: MenuItem, file: File) => void;
  onClearPhoto: (item: MenuItem) => void;
}) {
  return (
    <div className="space-y-4">
      {groups.map(([category, rows]) => (
        <section key={category} className="ho-card p-5">
          <div className="mb-3 flex items-end justify-between gap-3">
            <h3 className="text-base font-semibold">{category}</h3>
            <p className="text-xs font-semibold text-[#8b93a7]">{rows.length} items</p>
          </div>
          <ul className="space-y-3 lg:hidden">
            {rows.map((item) => (
              <li key={item.id} className="rounded-xl border border-[#eceef5] px-3 py-3">
                <div className="mb-3">
                  <HotelOwnerMenuPhoto
                    item={item}
                    busy={busyId === item.id}
                    onPick={(file) => onPhoto(item, file)}
                    onClear={() => onClearPhoto(item)}
                  />
                </div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{item.name}</p>
                    {item.detail ? <p className="mt-0.5 text-xs text-[#8b93a7]">{item.detail}</p> : null}
                    <p className="mt-1 text-xs text-[#5d6578]">{formatRoomServiceServes(item.serves)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatHotelRupee(item.price)}</p>
                    <div className="mt-1">
                      <HoPill tone={item.soldOut ? "bad" : "ok"}>{item.soldOut ? "Sold out" : "Available"}</HoPill>
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={busyId === item.id} onClick={() => onSoldOut(item)} className={item.soldOut ? "ho-btn ho-btn-sm" : "ho-btn-ghost ho-btn-sm"}>
                    {item.soldOut ? "Restock" : "Sold out"}
                  </button>
                  <button type="button" disabled={!!busyId} onClick={() => onEdit(item)} className="ho-btn-ghost ho-btn-sm">
                    Edit
                  </button>
                  <button type="button" disabled={busyId === item.id} onClick={() => onDelete(item)} className="ho-btn-danger ho-btn-sm">
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto lg:block">
          <table className="ho-table min-w-[720px]">
            <thead>
              <tr>
                <th>Item</th>
                <th>Price</th>
                <th>Persons</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="flex items-start gap-3">
                      <HotelOwnerMenuPhoto
                        item={item}
                        busy={busyId === item.id}
                        onPick={(file) => onPhoto(item, file)}
                        onClear={() => onClearPhoto(item)}
                      />
                      <div>
                        <p className="font-semibold">{item.name}</p>
                        {item.detail ? <p className="mt-0.5 text-xs text-[#8b93a7]">{item.detail}</p> : null}
                      </div>
                    </div>
                  </td>
                  <td className="font-semibold">{formatHotelRupee(item.price)}</td>
                  <td>{formatRoomServiceServes(item.serves)}</td>
                  <td>
                    <HoPill tone={item.soldOut ? "bad" : "ok"}>{item.soldOut ? "Sold out" : "Available"}</HoPill>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => onSoldOut(item)}
                        className={item.soldOut ? "ho-btn ho-btn-sm" : "ho-btn-ghost ho-btn-sm"}
                      >
                        {item.soldOut ? "Restock" : "Sold out"}
                      </button>
                      <button type="button" disabled={!!busyId} onClick={() => onEdit(item)} className="ho-btn-ghost ho-btn-sm">
                        Edit
                      </button>
                      <button type="button" disabled={busyId === item.id} onClick={() => onDelete(item)} className="ho-btn-danger ho-btn-sm">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      ))}
    </div>
  );
}

export function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
