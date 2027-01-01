export type HotelMealPlan = "EP" | "CP" | "MAP" | "AP";
export type HotelBookingSource = "direct" | "travel_agent";

export const hotelBookingSourceOptions: { value: HotelBookingSource; label: string }[] = [
  { value: "direct", label: "Direct booking" },
  { value: "travel_agent", label: "Travel agent booking" },
];

export function parseHotelBookingSource(raw: unknown): HotelBookingSource | null {
  const value = String(raw || "").trim().toLowerCase();
  if (value === "direct") return "direct";
  if (value === "travel_agent" || value === "agent" || value === "travel-agent") return "travel_agent";
  return null;
}

export function formatHotelBookingSource(source?: string, agentName?: string) {
  if (parseHotelBookingSource(source) === "travel_agent") {
    const clean = String(agentName || "").trim();
    return clean ? `Travel agent · ${clean}` : "Travel agent";
  }
  return "Direct";
}

export const hotelMealPlanOptions: { value: HotelMealPlan; label: string }[] = [
  { value: "EP", label: "EP · Room only" },
  { value: "CP", label: "CP · Breakfast" },
  { value: "MAP", label: "MAP · Breakfast and dinner" },
  { value: "AP", label: "AP · All meals" },
];

export function parseHotelMealPlan(raw: unknown): HotelMealPlan | null {
  const value = String(raw || "").trim().toUpperCase();
  if (value === "EP" || value === "CP" || value === "MAP" || value === "AP") return value;
  return null;
}

export function formatHotelMealPlan(plan?: string) {
  const parsed = parseHotelMealPlan(plan) || "EP";
  return hotelMealPlanOptions.find((entry) => entry.value === parsed)?.label || "EP · Room only";
}

export function parseBookingPersons(raw: unknown) {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 2) return null;
  return value;
}

export function cleanExtraService(raw: unknown) {
  return String(raw || "").trim().replace(/\s+/g, " ");
}
