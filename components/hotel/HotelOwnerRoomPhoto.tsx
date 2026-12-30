"use client";

import Image from "next/image";

export function HotelOwnerRoomPhoto({
  photoUrl,
  label,
  busy,
  onPick,
  onClear,
}: {
  photoUrl?: string;
  label: string;
  busy: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  const custom = Boolean(photoUrl);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {custom ? (
        <Image
          src={photoUrl || ""}
          alt={`${label} photo`}
          width={56}
          height={56}
          unoptimized
          className="h-14 w-14 rounded-xl object-cover"
        />
      ) : (
        <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#f4f6fb] text-[11px] text-[#8b93a7]">
          No photo
        </span>
      )}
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
          Remove photo
        </button>
      ) : null}
    </div>
  );
}
