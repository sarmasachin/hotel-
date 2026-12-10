/** Point 2 — room housekeeping for front desk / owner. */

export type HousekeepingStatus = "dirty" | "cleaning" | "ready";

export const housekeepingStatuses: HousekeepingStatus[] = ["dirty", "cleaning", "ready"];

export function parseHousekeepingStatus(raw: unknown): HousekeepingStatus | null {
  const value = String(raw || "")
    .trim()
    .toLowerCase();
  if (value === "dirty" || value === "cleaning" || value === "ready") return value;
  return null;
}

export function formatHousekeepingStatus(status?: HousekeepingStatus | null) {
  if (status === "dirty") return "Dirty";
  if (status === "cleaning") return "Cleaning";
  return "Ready";
}

export function defaultHousekeepingForSeed(_guestName?: string): HousekeepingStatus {
  return "ready";
}

/** Checkout always leaves the room dirty until housekeepers finish. */
export function housekeepingAfterCheckout(): HousekeepingStatus {
  return "dirty";
}

export function canCheckInWithHousekeeping(status?: HousekeepingStatus | null) {
  return (status || "ready") === "ready";
}
