"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { encode } from "uqr";
import { claimPayment, clearOrder, orderOnTable, readOrder, writeOrder, writeShot, type PlacedOrder } from "@/lib/cart-storage";
import { useHydrated, usePlacedOrder, useShot } from "@/lib/use-guest-session";
import { formatRupee } from "@/lib/format-rupee";
import type { MenuRestaurant } from "@/lib/demo-menu";
import { BackToWebsite } from "@/components/BackToWebsite";
import { PayGateway } from "@/components/pay/PayGateway";

export function PayNow({
  restaurant,
  menuPath,
  cartPath,
  trackPath,
  onBack,
}: {
  restaurant: MenuRestaurant;
  menuPath: string;
  cartPath: string;
  trackPath?: string;
  onBack?: () => void;
}) {
  const ready = useHydrated();
  const storedOrder = usePlacedOrder(restaurant.slug);
  const order = storedOrder && orderOnTable(storedOrder, restaurant) ? storedOrder : null;
  const shot = useShot(restaurant.slug);
  const [copied, setCopied] = useState(false);
  const [payAmount, setPayAmount] = useState<number | null>(null);
  const orderId = order?.id;
  const orderTable = order?.table || null;

  useEffect(() => {
    if (!orderId) return;
    const id = orderId;
    let stop = false;
    async function load() {
      try {
        const response = await fetch(`/api/orders?slug=${encodeURIComponent(restaurant.slug)}&id=${encodeURIComponent(id)}`, {
          cache: "no-store",
        });
        if (!stop && response.status === 404) {
          const local = readOrder(restaurant.slug);
          if (local && local.id === id) clearOrder(restaurant.slug);
          return;
        }
        const data = response.ok
          ? ((await response.json()) as { ok?: boolean; order?: { paid?: boolean; claim?: boolean; refunded?: boolean; cancelled?: boolean } })
          : null;
        if (!stop && data?.ok && data.order) {
          const local = readOrder(restaurant.slug);
          if (local && local.id === id) {
            writeOrder(restaurant.slug, {
              ...local,
              paid: data.order.paid === true,
              claim: data.order.claim === true,
              refunded: data.order.refunded === true,
              cancelled: data.order.cancelled === true,
            });
          }
        }
        const tableQuery = orderTable ? `&table=${encodeURIComponent(orderTable)}` : "";
        const billResponse = await fetch(
          `/api/orders/bill?slug=${encodeURIComponent(restaurant.slug)}${tableQuery}&id=${encodeURIComponent(id)}`,
          { cache: "no-store" },
        );
        const bill = billResponse.ok ? ((await billResponse.json()) as { ok?: boolean; orderRemaining?: number }) : null;
        if (!stop && bill?.ok && typeof bill.orderRemaining === "number") setPayAmount(bill.orderRemaining);
      } catch {
        /* Keep the last payable amount if the poll fails. */
      }
    }
    void load();
    const tick = window.setInterval(() => void load(), 4000);
    return () => {
      stop = true;
      window.clearInterval(tick);
    };
  }, [restaurant.slug, orderId, orderTable]);

  if (!ready) return <div className="min-h-dvh bg-white" />;

  if (!order) {
    return (
      <EmptyPay
        title="No order to pay"
        detail="Place an order from the menu first."
        href={menuPath}
        action="Back to menu"
      />
    );
  }

  if (order.cancelled) {
    return (
      <EmptyPay
        title="Order cancelled"
        detail="This order was cancelled by the restaurant. No payment is due."
        href={trackPath || menuPath}
        action={trackPath ? "Track order" : "Back to menu"}
      />
    );
  }

  if (order.refunded) {
    return (
      <EmptyPay
        title="Payment refunded"
        detail="This payment was refunded. No more UPI steps on this order."
        href={trackPath || menuPath}
        action={trackPath ? "Track order" : "Back to menu"}
      />
    );
  }

  if (order.paid || payAmount === 0) {
    return (
      <EmptyPay
        title="Already paid"
        detail="This payment is confirmed. No more payment steps on this order."
        href={trackPath || menuPath}
        action={trackPath ? "Track order" : "Back to menu"}
      />
    );
  }

  if (order.pay !== "now") {
    return (
      <EmptyPay
        title={
          order.tableLabel === "Delivery"
            ? "Pay on delivery"
            : order.tableLabel === "Takeaway"
              ? "Pay at pickup"
              : "Pay at the table"
        }
        detail="This order is Pay Later. Reception will settle the bill. It stays unpaid until then."
        href={cartPath}
        action="Back to order"
      />
    );
  }

  const due = payAmount ?? order.total;
  const hasUpi = Boolean(restaurant.upiId?.trim());
  const link = hasUpi ? upiLink(restaurant.name, restaurant.upiId.trim(), order, due) : "";

  function tellStaff() {
    claimPayment(restaurant.slug);
  }

  async function copyUpi() {
    if (!hasUpi) return;
    try {
      await navigator.clipboard.writeText(restaurant.upiId.trim());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-4 py-4">
        {onBack ? (
          <button type="button" onClick={onBack} className="text-sm font-medium text-neutral-600">
            ← Order
          </button>
        ) : (
          <Link href={cartPath} className="text-sm font-medium text-neutral-600">
            ← Order
          </Link>
        )}
        <BackToWebsite className="mt-2 inline-block text-sm font-medium text-neutral-600" />
        <p className="mt-4 text-sm text-neutral-500">{order.tableLabel}</p>
        <h1 className="text-2xl font-semibold tracking-tight">Pay now</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Order {order.id}
          {order.email ? ` · ${order.email}` : ""}
        </p>

        <div className="mt-6 rounded-3xl border border-neutral-200 px-4 py-5 text-center">
          {hasUpi ? (
            <>
              <div className="mx-auto w-fit rounded-2xl border border-neutral-200 bg-white p-3">
                <QrMark value={link} />
              </div>
              <p className="mt-4 text-3xl font-semibold tracking-tight">{formatRupee(due)}</p>
              <p className="mt-1 text-sm text-neutral-500">{due < order.total ? "Pay the remaining amount" : "Pay this exact amount"}</p>
              <p className="mt-4 text-sm font-medium">{restaurant.name}</p>
              <p className="mt-1 break-all text-sm text-neutral-600">{restaurant.upiId}</p>
              <button type="button" onClick={copyUpi} className="mt-2 text-sm font-semibold underline">
                {copied ? "Copied" : "Copy UPI ID"}
              </button>
            </>
          ) : (
            <>
              <p className="text-3xl font-semibold tracking-tight">{formatRupee(due)}</p>
              <p className="mt-2 text-sm font-medium text-neutral-900">{restaurant.name}</p>
              <p className="mt-2 text-sm text-neutral-600">
                Direct UPI QR is not configured yet. Please pay at the counter or ask staff for payment details.
              </p>
            </>
          )}
        </div>

        <ul className="mt-6 space-y-2 text-sm">
          {order.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-3">
              <span>
                {line.qty} × {line.name}
              </span>
              <span>{formatRupee(line.price * line.qty)}</span>
            </li>
          ))}
        </ul>

        <PayGateway
          slug={restaurant.slug}
          orderId={order.id}
          restaurantName={restaurant.name}
          onPaid={() => {
            const local = readOrder(restaurant.slug);
            if (local && local.id === order.id) writeOrder(restaurant.slug, { ...local, paid: true, claim: true });
          }}
        />

        <a
          href={link}
          className="mt-6 flex h-12 w-full items-center justify-center rounded-full border border-neutral-900 text-sm font-semibold"
        >
          Open UPI app
        </a>
        <button
          type="button"
          onClick={tellStaff}
          disabled={order.claim}
          className="mt-3 h-12 w-full rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-60"
        >
          {order.claim ? "Waiting for staff" : "I have paid"}
        </button>
        <p className="mt-3 text-sm text-neutral-600">
          {order.claim
            ? "You told the restaurant you have paid. Staff still have to confirm it. This order is not marked paid."
            : "Not paid yet. Staff confirm the UPI payment. This phone cannot mark the order paid."}
        </p>
        {order.claim ? <ShotUpload slug={restaurant.slug} shot={shot} /> : null}
        {trackPath ? (
          <Link
            href={trackPath}
            className="mt-4 flex h-12 w-full items-center justify-center rounded-full border border-neutral-300 bg-white text-sm font-semibold"
          >
            Track order
          </Link>
        ) : null}
        <p className="mt-2 text-sm text-neutral-500">Sample QR for this demo. Do not send real money to it.</p>
      </div>
    </div>
  );
}

function ShotUpload({ slug, shot }: { slug: string; shot: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose a photo of the payment screen.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const dataUrl = await shrinkShot(file);
      writeShot(slug, dataUrl);
    } catch {
      setError("That photo is too large. Try another screenshot.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-3xl border border-neutral-200 px-4 py-4">
      <p className="text-sm font-semibold">Payment screenshot</p>
      <p className="mt-1 text-sm text-neutral-600">Optional. Upload the UPI success screen so staff can check it.</p>
      {shot ? (
        // User-chosen photo, not a menu file. next/image cannot take this data URL.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shot} alt="Payment screenshot" className="mt-3 max-h-56 w-full rounded-2xl object-contain" />
      ) : null}
      <label className="mt-3 flex h-12 cursor-pointer items-center justify-center rounded-full border border-neutral-900 text-sm font-semibold">
        {busy ? "Uploading..." : shot ? "Change screenshot" : "Upload screenshot"}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} />
      </label>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      {shot ? (
        <p className="mt-2 text-sm text-neutral-600">Screenshot added. Staff will check it. This order is not marked paid.</p>
      ) : null}
    </div>
  );
}

async function shrinkShot(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(bitmap, 0, 0, width, height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
  if (dataUrl.length > 1_500_000) throw new Error("large");
  return dataUrl;
}

function QrMark({ value }: { value: string }) {
  const qr = encode(value, { ecc: "M", border: 2 });
  return (
    <svg
      width={232}
      height={232}
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      role="img"
      aria-label="UPI QR for this order"
      className="h-[232px] w-[232px]"
    >
      <rect width={qr.size} height={qr.size} fill="#ffffff" />
      {qr.data.flatMap((row, y) =>
        row.flatMap((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#171717" /> : [])),
      )}
    </svg>
  );
}

function EmptyPay({ title, detail, href, action }: { title: string; detail: string; href: string; action: string }) {
  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-4 py-8">
        <BackToWebsite className="mb-4 inline-block text-sm font-medium text-neutral-600" />
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-neutral-600">{detail}</p>
        <Link
          href={href}
          className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
        >
          {action}
        </Link>
      </div>
    </div>
  );
}

function upiLink(name: string, upiId: string, order: PlacedOrder, amount: number) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: name,
    am: String(amount),
    cu: "INR",
    tn: `Order ${order.id}`,
  });
  return `upi://pay?${params.toString()}`;
}
