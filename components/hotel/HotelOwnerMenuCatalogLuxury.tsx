"use client";

import { formatHotelRupee, formatRoomServiceServes } from "@/lib/demo-hotel";
import { HotelOwnerMenuPhoto } from "@/components/hotel/HotelOwnerMenuPhoto";
import type { MenuItem } from "@/components/hotel/HotelOwnerMenuPanelParts";
import type { MenuViewMode } from "@/components/hotel/HotelOwnerMenuToolbar";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

export function HotelOwnerMenuCatalogLuxury({
  groups,
  viewMode,
  busyId,
  onSoldOut,
  onEdit,
  onDelete,
  onPhoto,
  onClearPhoto,
}: {
  groups: [string, MenuItem[]][];
  viewMode: MenuViewMode;
  busyId: string;
  onSoldOut: (item: MenuItem) => void;
  onEdit: (item: MenuItem) => void;
  onDelete: (item: MenuItem) => void;
  onPhoto: (item: MenuItem, file: File) => void;
  onClearPhoto: (item: MenuItem) => void;
}) {
  if (viewMode === "table") {
    const flat = groups.flatMap(([cat, rows]) => rows.map((item) => ({ cat, item })));
    return (
      <div className="ho-menu-table-wrap">
        <table className="ho-menu-table w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#e7ebf4]">
              <th className="px-4 py-3">Dish</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3">Portion</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef1f7]">
            {flat.map(({ cat, item }) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <div className="flex items-start gap-3">
                    <HotelOwnerMenuPhoto
                      item={item}
                      busy={busyId === item.id}
                      onPick={(file) => onPhoto(item, file)}
                      onClear={() => onClearPhoto(item)}
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-[#13162b]">{item.name}</p>
                      {item.detail ? <p className="mt-0.5 text-xs text-[#8b93a7]">{item.detail}</p> : null}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-lg bg-[#f4f6fb] px-2.5 py-1 text-xs font-semibold text-[#475569]">{cat}</span>
                </td>
                <td className="px-4 py-3 text-right font-bold tabular-nums text-[#13162b]">
                  {formatHotelRupee(item.price)}
                </td>
                <td className="px-4 py-3 text-xs font-semibold text-[#475569]">
                  {formatRoomServiceServes(item.serves)}
                </td>
                <td className="px-4 py-3">
                  <HoPill tone={item.soldOut ? "bad" : "ok"}>{item.soldOut ? "Sold out" : "Available"}</HoPill>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex flex-wrap justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => onSoldOut(item)}
                      className={`h-8 rounded-full px-3 text-xs font-bold transition disabled:opacity-50 ${
                        item.soldOut
                          ? "bg-[#10b981] text-white hover:opacity-95"
                          : "border border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]"
                      }`}
                    >
                      {item.soldOut ? "Restock" : "Sold out"}
                    </button>
                    <button
                      type="button"
                      disabled={!!busyId}
                      onClick={() => onEdit(item)}
                      className="h-8 rounded-full border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => onDelete(item)}
                      className="h-8 rounded-full border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {groups.map(([category, rows]) => (
        <section key={category} className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-extrabold tracking-tight text-[#13162b]">{category}</h3>
              <span className="rounded-full border border-[#e2e8f0] bg-white px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#475569]">
                {rows.length} dish{rows.length === 1 ? "" : "es"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((item) => (
              <article key={item.id} className={`ho-menu-card p-4 pt-5 ${item.soldOut ? "is-sold-out" : ""}`}>
                <div className="flex items-start gap-3.5">
                  <div className="shrink-0">
                    <HotelOwnerMenuPhoto
                      item={item}
                      busy={busyId === item.id}
                      onPick={(file) => onPhoto(item, file)}
                      onClear={() => onClearPhoto(item)}
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold leading-snug text-[#13162b]">{item.name}</h4>
                      <HoPill tone={item.soldOut ? "bad" : "ok"}>
                        {item.soldOut ? "Sold out" : "Live"}
                      </HoPill>
                    </div>
                    {item.detail ? (
                      <p className="line-clamp-2 text-xs text-[#64748b]">{item.detail}</p>
                    ) : (
                      <p className="text-xs italic text-[#94a3b8]">No description</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <span className="ho-menu-price">{formatHotelRupee(item.price)}</span>
                      <span className="rounded-lg bg-[#f4f6fb] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                        {formatRoomServiceServes(item.serves)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-[#eef1f8] pt-3">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => onSoldOut(item)}
                    className={`inline-flex h-8 flex-1 items-center justify-center rounded-xl text-xs font-bold transition disabled:opacity-50 ${
                      item.soldOut
                        ? "bg-gradient-to-r from-[#10b981] to-[#059669] text-white shadow-sm hover:opacity-95"
                        : "border border-[#e2e8f0] bg-white text-[#334155] hover:border-amber-200 hover:bg-amber-50 hover:text-amber-800"
                    }`}
                  >
                    {item.soldOut ? "Restock now" : "Mark sold out"}
                  </button>
                  <button
                    type="button"
                    disabled={!!busyId}
                    onClick={() => onEdit(item)}
                    className="inline-flex h-8 items-center justify-center rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-bold text-[#334155] hover:bg-[#f8fafc] disabled:opacity-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => onDelete(item)}
                    className="inline-flex h-8 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
