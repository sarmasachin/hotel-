import type { KitchenStatus } from "@/lib/cart-storage";

export function ownerStatusLabel(status: KitchenStatus | "cancelled") {
  if (status === "cancelled") return "Cancelled";
  if (status === "received") return "Pending";
  if (status === "preparing") return "Preparing";
  if (status === "ready") return "Ready";
  return "Completed";
}
