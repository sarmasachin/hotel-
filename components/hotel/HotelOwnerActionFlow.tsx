"use client";

import { HoPill } from "@/components/hotel/HotelOwnerUi";

export function HotelOwnerActionFlow({
  arrivals,
  staying,
  departures,
  dirtyRooms,
  openRequests,
  openKitchen,
  onOpenSheet,
  onOpenStays,
  onOpenRequests,
  onOpenOrders,
}: {
  arrivals: number;
  staying: number;
  departures: number;
  dirtyRooms: number;
  openRequests: number;
  openKitchen: number;
  onOpenSheet: () => void;
  onOpenStays: () => void;
  onOpenRequests: () => void;
  onOpenOrders: () => void;
}) {
  const steps = [
    {
      key: "arrivals",
      label: "Arrivals today",
      count: arrivals,
      hint: arrivals > 0 ? "Ready for check-in" : "None pending",
      tone: arrivals > 0 ? ("brand" as const) : ("ok" as const),
      stateClass: "",
      onClick: onOpenSheet,
    },
    {
      key: "staying",
      label: "Staying now",
      count: staying,
      hint: staying > 0 ? "Active room stays" : "All rooms vacant",
      tone: "info" as const,
      stateClass: "",
      onClick: onOpenStays,
    },
    {
      key: "departures",
      label: "Checkouts due",
      count: departures,
      hint: departures > 0 ? "Settle & check out" : "Clear for today",
      tone: departures > 0 ? ("warn" as const) : ("ok" as const),
      stateClass: departures > 0 ? "is-warn" : "",
      onClick: onOpenStays,
    },
    {
      key: "hk",
      label: "Housekeeping",
      count: dirtyRooms,
      hint: dirtyRooms > 0 ? "Dirty / cleaning" : "All rooms ready",
      tone: dirtyRooms > 0 ? ("warn" as const) : ("ok" as const),
      stateClass: dirtyRooms > 0 ? "is-warn" : "",
      onClick: onOpenStays,
    },
    {
      key: "live",
      label: "Requests & kitchen",
      count: openRequests + openKitchen,
      hint: `${openRequests} req · ${openKitchen} order`,
      tone: openRequests + openKitchen > 0 ? ("bad" as const) : ("ok" as const),
      stateClass: openRequests + openKitchen > 0 ? "is-alert" : "",
      onClick: openRequests > 0 ? onOpenRequests : onOpenOrders,
    },
  ];

  return (
    <section aria-label="Today's operations flow">
      <div className="mb-2.5 flex items-center justify-between px-0.5">
        <p className="ho-section-label">Today’s operational flow</p>
        <p className="text-xs font-medium text-[#8b93a7]">Tap any stage to act</p>
      </div>
      <div className="ho-flow-grid">
        {steps.map((step) => (
          <button
            key={step.key}
            type="button"
            onClick={step.onClick}
            className={`ho-flow-card ${step.stateClass}`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#5d6578]">{step.label}</span>
              <HoPill tone={step.tone}>{step.count > 0 ? "Live" : "Clear"}</HoPill>
            </div>
            <span className="ho-flow-num">{step.count}</span>
            <span className="mt-1 text-xs text-[#8b93a7]">{step.hint}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
