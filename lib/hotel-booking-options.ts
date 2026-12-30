export type HotelMealPlan = "EP" | "CP" | "MAP" | "AP";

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
  if (!Number.isInteger(value) || value < 1 || value > 8) return null;
  return value;
}

export function cleanExtraService(raw: unknown) {
  return String(raw || "").trim().replace(/\s+/g, " ");
}
