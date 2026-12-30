"use client";

import { HoEmpty, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";

export type HotelOwnerBillRow = {
  roomToken: string;
  roomLabel: string;
  stayPhase: string;
  guestNameMasked: string;
  grandTotalLabel: string;
  remainingLabel: string;
  remaining: number;
  settled: boolean;
  settledToday: boolean;
};

export function HotelOwnerBillsPanel({
  bills,
  onOpenStays,
}: {
  bills: HotelOwnerBillRow[];
  onOpenStays: () => void;
}) {
  const open = bills.filter((bill) => bill.stayPhase === "active" && !bill.settled);
  const settled = bills.filter((bill) => bill.settledToday);
  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Collections"
        title="Bills"
        detail="Open stay bills and bills settled today. Open Stays to review or settle a room bill."
        meta={`${open.length} open · ${settled.length} settled today`}
        actions={
          <button type="button" onClick={onOpenStays} className="ho-btn">
            Open Stays
          </button>
        }
      />
      {open.length === 0 && settled.length === 0 ? (
        <HoEmpty title="No open or settled bills right now" detail="Active stay bills and today’s settlements appear here." />
      ) : (
        <ul className="space-y-3">
          {[...open, ...settled.filter((bill) => !open.some((entry) => entry.roomToken === bill.roomToken))]
            .map((bill) => (
              <li key={bill.roomToken} className="ho-card flex flex-wrap items-center justify-between gap-3 px-4 py-4">
                <div>
                  <p className="font-semibold">{bill.roomLabel}</p>
                  <p className="mt-1 text-sm text-[#5d6578]">
                    {bill.stayPhase === "active" ? bill.guestNameMasked : "Last stay"} · total {bill.grandTotalLabel}
                  </p>
                </div>
                <div className="text-right">
                  <HoPill tone={bill.stayPhase === "active" && !bill.settled ? "warn" : "ok"}>
                    {bill.stayPhase === "active" && !bill.settled ? "Open" : "Settled today"}
                  </HoPill>
                  <p className="mt-2 text-sm font-semibold">{bill.remainingLabel}</p>
                </div>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
