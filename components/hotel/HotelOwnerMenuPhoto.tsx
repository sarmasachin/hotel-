"use client";

import Image from "next/image";
import type { MenuItem } from "@/components/hotel/HotelOwnerMenuPanelParts";

export function HotelOwnerMenuPhoto({
  item,
  busy,
  onPick,
  onClear,
}: {
  item: MenuItem;
  busy: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  const custom = item.image.startsWith("/api/menu-photo");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Image
        src={item.image}
        alt=""
        width={44}
        height={44}
        unoptimized={custom}
        className="h-11 w-11 rounded-xl object-cover"
      />
      <label className="ho-btn-ghost ho-btn-sm cursor-pointer">
        Photo
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onPick(file);
          }}
        />
      </label>
      {custom ? (
        <button type="button" disabled={busy} onClick={onClear} className="ho-btn-ghost ho-btn-sm">
          Use default
        </button>
      ) : null}
    </div>
  );
}
