"use client";

import { useState } from "react";
import { kitchenStepIndex, type KitchenStatus, type PlacedOrder } from "@/lib/cart-storage";
import { formatRupee } from "@/lib/format-rupee";

export function formatPlacedTime(ms: number) {
  try {
    return new Date(ms).toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return "";
  }
}

export function estimatePrepLabel(order: PlacedOrder) {
  if (order.cancelled) return "Order cancelled";
  if (order.refunded) return "Payment refunded";
  if (order.kitchen === "served") {
    return order.channel === "delivery" ? "Delivered" : "Served";
  }
  if (order.kitchen === "ready") {
    return order.channel === "takeaway" || order.tableLabel === "Takeaway"
      ? "Ready for pickup"
      : order.channel === "delivery" || order.tableLabel === "Delivery"
        ? "Ready to dispatch"
        : "Ready to serve";
  }
  const qty = order.lines.reduce((sum, l) => sum + l.qty, 0);
  if (qty <= 2) return "Est. 10–15 min";
  if (qty <= 5) return "Est. 15–20 min";
  return "Est. 20–30 min";
}

export function buildReceiptShareText(order: PlacedOrder) {
  const lines = order.lines.map((l) => `${l.qty} × ${l.name} — ${formatRupee(l.price * l.qty)}`);
  return [
    `Order ${order.id} (${order.tableLabel})`,
    ...lines,
    `Total: ${formatRupee(order.total)}`,
    order.name ? `Guest: ${order.name}` : "",
    order.address ? `Address: ${order.address}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function CopyOrderIdButton({ orderId }: { orderId: string }) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* Ignore clipboard denial */
    }
  }

  return (
    <button
      type="button"
      onClick={() => void onCopy()}
      className={`cafe-order-copy-btn cafe-order-no-print ${copied ? "is-copied" : ""}`}
      aria-label={`Copy order ID ${orderId}`}
    >
      <span aria-hidden>{copied ? "✓" : "⧉"}</span>
      {copied ? "Copied" : "Copy ID"}
    </button>
  );
}

export function ShareReceiptButton({ order }: { order: PlacedOrder }) {
  const [state, setState] = useState<"idle" | "done">("idle");

  async function onShare() {
    const text = buildReceiptShareText(order);
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: `Order ${order.id}`, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setState("done");
      window.setTimeout(() => setState("idle"), 1800);
    } catch {
      /* User dismissed share sheet */
    }
  }

  return (
    <button type="button" onClick={() => void onShare()} className="cafe-order-btn">
      <span aria-hidden>{state === "done" ? "✓" : "↗"}</span>
      {state === "done" ? "Receipt copied" : "Share receipt"}
    </button>
  );
}

export function OrderMiniTimeline({
  status,
  mode,
}: {
  status: KitchenStatus;
  mode: "dinein" | "takeaway" | "delivery";
}) {
  const activeIdx = kitchenStepIndex(status);
  const steps: { id: KitchenStatus; label: string }[] = [
    { id: "received", label: "Received" },
    { id: "preparing", label: "Preparing" },
    { id: "ready", label: mode === "takeaway" ? "Pickup" : "Ready" },
    { id: "served", label: mode === "delivery" ? "Delivered" : mode === "takeaway" ? "Done" : "Served" },
  ];

  return (
    <div className="cafe-order-steps" aria-label="Kitchen order progress">
      {steps.map((step, idx) => {
        const done = idx < activeIdx;
        const current = idx === activeIdx;
        return (
          <div
            key={step.id}
            className={`cafe-order-step ${done ? "is-done" : ""} ${current ? "is-current" : ""}`}
          >
            <span className="cafe-order-step-dot" aria-hidden>
              {done ? "✓" : idx + 1}
            </span>
            <span className="cafe-order-step-label">{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}
