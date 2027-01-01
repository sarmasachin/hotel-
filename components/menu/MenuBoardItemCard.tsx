"use client";

import Image from "next/image";
import { DietMark } from "@/components/menu/DietMark";
import { formatRupee } from "@/lib/format-rupee";
import type { MenuItem } from "@/lib/demo-menu";

export function MenuBoardItemCard({
  item,
  count,
  restaurantOpen,
  needsTableQr,
  priority = false,
  onAdd,
  onRemove,
}: {
  item: MenuItem;
  count: number;
  restaurantOpen: boolean;
  needsTableQr: boolean;
  priority?: boolean;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const blocked = item.soldOut || !restaurantOpen;
  return (
    <article className="cafe-item-card">
      <div className="flex gap-3.5">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-[#ece2d3] bg-[#f2eadf] sm:h-28 sm:w-28">
          <Image
            src={item.image}
            unoptimized={item.image.startsWith("/api/")}
            alt={item.name}
            width={112}
            height={112}
            className={`h-full w-full object-cover ${item.soldOut ? "grayscale opacity-60" : ""}`}
            priority={priority}
          />
          {item.soldOut ? (
            <span className="absolute inset-x-1.5 bottom-1.5 rounded-full bg-[#1f1712]/80 px-2 py-0.5 text-center text-[10px] font-bold uppercase tracking-wider text-[#f8ecd9] backdrop-blur-sm">
              Sold out
            </span>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
          <div>
            <div className="flex items-start gap-2">
              <span className="mt-1 shrink-0">
                <DietMark diet={item.diet} />
              </span>
              <h3 className="text-[15px] font-bold leading-snug tracking-tight text-[#1f1712]">
                {item.name}
              </h3>
            </div>
            {item.detail ? (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#72604e]">
                {item.detail}
              </p>
            ) : null}
            {item.note ? (
              <p className="mt-1 inline-flex rounded-md bg-[#f3eadb] px-2 py-0.5 text-[10.5px] font-semibold text-[#6e4c26]">
                {item.note}
              </p>
            ) : null}
            {item.diet === "egg" ? (
              <p className="mt-1 text-[11px] font-semibold text-[#a16207]">Contains egg</p>
            ) : null}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-3">
            <p className="cafe-price">{formatRupee(item.price)}</p>
            {blocked ? (
              <span className="inline-flex h-9 items-center rounded-full border border-[#dfd4c4] bg-[#f4ede2] px-3.5 text-xs font-semibold text-[#7b6a58]">
                {item.soldOut ? "Sold out" : needsTableQr ? "Scan QR" : "Closed"}
              </span>
            ) : count === 0 ? (
              <button type="button" onClick={onAdd} className="cafe-add-btn">
                Add <span aria-hidden>+</span>
              </button>
            ) : (
              <div className="cafe-qty">
                <button
                  type="button"
                  onClick={onRemove}
                  className="flex h-9 w-9 items-center justify-center text-base leading-none hover:opacity-80"
                  aria-label="Remove one"
                >
                  −
                </button>
                <span className="min-w-5 text-center text-xs font-extrabold tabular-nums">
                  {count}
                </span>
                <button
                  type="button"
                  onClick={onAdd}
                  className="flex h-9 w-9 items-center justify-center text-base leading-none hover:opacity-80"
                  aria-label="Add one"
                >
                  +
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
