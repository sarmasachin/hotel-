import type { KitchenStatus } from "@/lib/cart-storage";

export const NEXT_STATUS: Partial<Record<KitchenStatus, KitchenStatus>> = {
  received: "preparing",
  preparing: "ready",
  ready: "served",
};

export const ACTION_LABEL: Partial<Record<KitchenStatus, string>> = {
  received: "Start preparing",
  preparing: "Mark ready",
  ready: "Mark served",
};

export function kitchenStatusLabel(status: KitchenStatus) {
  if (status === "received") return "New";
  if (status === "preparing") return "Preparing";
  if (status === "ready") return "Ready";
  return "Served";
}

export function formatElapsed(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s ago`;
  const mins = Math.floor(totalSec / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m ago`;
}

export function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
