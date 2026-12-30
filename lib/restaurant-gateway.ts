import { createHmac, timingSafeEqual } from "crypto";
import { getKitchenTicket, markTicketPaid, replaceKitchenTicket } from "@/lib/kitchen-orders";
import { getOwnerSettings } from "@/lib/owner-settings";
import { writeStoredSettings } from "@/lib/local-store";
import { collectedOpenSplitAmount, openSplitForOrder } from "@/lib/restaurant-split";
import { closeSettledMerges } from "@/lib/restaurant-merge";

export type GatewayPublic = {
  keyId: string;
  keySecretSet: boolean;
  webhookSecretSet: boolean;
  enabled: boolean;
};

function clean(value: string) {
  return value.trim();
}

export function isRazorpayKeyId(value: string) {
  return /^rzp_(test|live)_[A-Za-z0-9]+$/.test(value.trim());
}

export function gatewayPublic(slug: string): GatewayPublic {
  const settings = getOwnerSettings(slug);
  const keyId = typeof settings.razorpayKeyId === "string" ? settings.razorpayKeyId : "";
  const keySecretSet = typeof settings.razorpayKeySecret === "string" && settings.razorpayKeySecret.length > 0;
  return {
    keyId,
    keySecretSet,
    webhookSecretSet: typeof settings.razorpayWebhookSecret === "string" && settings.razorpayWebhookSecret.length > 0,
    enabled: isRazorpayKeyId(keyId) && keySecretSet,
  };
}

export function gatewaySecrets(slug: string) {
  const settings = getOwnerSettings(slug);
  const keyId = typeof settings.razorpayKeyId === "string" ? settings.razorpayKeyId.trim() : "";
  const keySecret = typeof settings.razorpayKeySecret === "string" ? settings.razorpayKeySecret : "";
  const webhookSecret = typeof settings.razorpayWebhookSecret === "string" ? settings.razorpayWebhookSecret : "";
  if (!isRazorpayKeyId(keyId) || !keySecret) return null;
  return { keyId, keySecret, webhookSecret };
}

export function saveGatewaySettings(
  slug: string,
  patch: { keyId?: string; keySecret?: string; webhookSecret?: string; clear?: boolean },
) {
  const prev = getOwnerSettings(slug);
  if (patch.clear) {
    const next = { ...prev };
    delete next.razorpayKeyId;
    delete next.razorpayKeySecret;
    delete next.razorpayWebhookSecret;
    writeStoredSettings(slug, next);
    return { ok: true as const, gateway: gatewayPublic(slug) };
  }
  const next = { ...prev };
  if (typeof patch.keyId === "string") {
    const keyId = clean(patch.keyId);
    if (keyId && !isRazorpayKeyId(keyId)) return { ok: false as const, error: "Enter a Razorpay key ID like rzp_test_..." };
    if (keyId) next.razorpayKeyId = keyId;
    else delete next.razorpayKeyId;
  }
  if (typeof patch.keySecret === "string" && clean(patch.keySecret)) {
    const secret = clean(patch.keySecret);
    if (secret.length < 8 || secret.length > 80 || /\s/.test(secret)) {
      return { ok: false as const, error: "Enter the Razorpay key secret." };
    }
    next.razorpayKeySecret = secret;
  }
  if (typeof patch.webhookSecret === "string" && clean(patch.webhookSecret)) {
    const secret = clean(patch.webhookSecret);
    if (secret.length < 8 || secret.length > 80 || /\s/.test(secret)) {
      return { ok: false as const, error: "Enter the Razorpay webhook secret." };
    }
    next.razorpayWebhookSecret = secret;
  }
  writeStoredSettings(slug, next);
  return { ok: true as const, gateway: gatewayPublic(slug) };
}

export function gatewayDueAmount(slug: string, orderId: string) {
  const ticket = getKitchenTicket(slug, orderId);
  if (!ticket || ticket.stayId || ticket.roomToken) return { ok: false as const, error: "Order not found." };
  if (ticket.cancelled) return { ok: false as const, error: "Cancelled orders cannot be paid." };
  if (ticket.refunded) return { ok: false as const, error: "Refunded orders cannot be paid." };
  if (ticket.paid) return { ok: false as const, error: "This order is already paid." };
  if (ticket.pay !== "now") return { ok: false as const, error: "This order is Pay Later." };
  if (openSplitForOrder(slug, ticket.id)) return { ok: false as const, error: "This bill is split. Pay the split shares." };
  const due = Math.max(0, ticket.total - collectedOpenSplitAmount(slug, [ticket.id]));
  if (due <= 0) return { ok: false as const, error: "Nothing left to pay." };
  return { ok: true as const, ticket, due, paise: Math.round(due * 100) };
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyCheckoutSignature(secret: string, orderId: string, paymentId: string, signature: string) {
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqual(expected, signature);
}

export function verifyWebhookSignature(secret: string, rawBody: string, signature: string) {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}

async function razorpayFetch(keyId: string, keySecret: string, path: string, init?: RequestInit) {
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  return { ok: response.ok, status: response.status, data };
}

export async function createGatewayOrder(slug: string, orderId: string) {
  const secrets = gatewaySecrets(slug);
  if (!secrets) return { ok: false as const, error: "Online payment is not configured." };
  const due = gatewayDueAmount(slug, orderId);
  if (!due.ok) return due;
  const created = await razorpayFetch(secrets.keyId, secrets.keySecret, "/orders", {
    method: "POST",
    body: JSON.stringify({
      amount: due.paise,
      currency: "INR",
      receipt: due.ticket.id,
      notes: { slug, orderId: due.ticket.id },
    }),
  });
  const gatewayOrderId = typeof created.data?.id === "string" ? created.data.id : "";
  if (!created.ok || !gatewayOrderId) {
    return { ok: false as const, error: "Could not start online payment. Try UPI or ask staff." };
  }
  replaceKitchenTicket({ ...due.ticket, gatewayOrderId, updatedAt: Date.now() });
  return {
    ok: true as const,
    keyId: secrets.keyId,
    gatewayOrderId,
    amount: due.paise,
    currency: "INR",
    name: due.ticket.name,
    phone: due.ticket.phone,
    email: due.ticket.email,
    orderId: due.ticket.id,
  };
}

async function paymentMatches(slug: string, paymentId: string, gatewayOrderId: string, paise: number) {
  const secrets = gatewaySecrets(slug);
  if (!secrets) return false;
  const payment = await razorpayFetch(secrets.keyId, secrets.keySecret, `/payments/${encodeURIComponent(paymentId)}`);
  if (!payment.ok || !payment.data) return false;
  return (
    payment.data.status === "captured" &&
    payment.data.order_id === gatewayOrderId &&
    Number(payment.data.amount) === paise &&
    payment.data.currency === "INR"
  );
}

export async function confirmGatewayPayment(
  slug: string,
  orderId: string,
  input: { gatewayOrderId: string; paymentId: string; signature: string },
) {
  const secrets = gatewaySecrets(slug);
  if (!secrets) return { ok: false as const, error: "Online payment is not configured." };
  const ticket = getKitchenTicket(slug, orderId);
  if (!ticket) return { ok: false as const, error: "Order not found." };
  if (ticket.paid && ticket.gatewayPaymentId === input.paymentId) return { ok: true as const, order: ticket };
  if (ticket.paid) return { ok: false as const, error: "This order is already paid." };
  if (!ticket.gatewayOrderId || ticket.gatewayOrderId !== input.gatewayOrderId) {
    return { ok: false as const, error: "Payment does not match this order." };
  }
  if (!verifyCheckoutSignature(secrets.keySecret, input.gatewayOrderId, input.paymentId, input.signature)) {
    return { ok: false as const, error: "Payment could not be verified." };
  }
  const due = gatewayDueAmount(slug, orderId);
  if (!due.ok) return due;
  if (!(await paymentMatches(slug, input.paymentId, input.gatewayOrderId, due.paise))) {
    return { ok: false as const, error: "Payment is not captured yet." };
  }
  const paid = markTicketPaid(slug, orderId, "razorpay", "online");
  if (!paid) return { ok: false as const, error: "Order not found." };
  const next = replaceKitchenTicket({ ...paid, gatewayPaymentId: input.paymentId, updatedAt: Date.now() });
  closeSettledMerges(slug);
  return { ok: true as const, order: next };
}

export async function applyGatewayWebhook(slug: string, paymentId: string, gatewayOrderId: string, orderId: string) {
  const ticket = getKitchenTicket(slug, orderId);
  if (!ticket || ticket.gatewayOrderId !== gatewayOrderId) return { ok: false as const, error: "Order not found." };
  if (ticket.paid) return { ok: true as const };
  const due = gatewayDueAmount(slug, orderId);
  if (!due.ok) return due;
  if (!(await paymentMatches(slug, paymentId, gatewayOrderId, due.paise))) {
    return { ok: false as const, error: "Payment is not captured yet." };
  }
  const paid = markTicketPaid(slug, orderId, "razorpay", "online");
  if (!paid) return { ok: false as const, error: "Order not found." };
  replaceKitchenTicket({ ...paid, gatewayPaymentId: paymentId, updatedAt: Date.now() });
  closeSettledMerges(slug);
  return { ok: true as const };
}
