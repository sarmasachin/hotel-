"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { formatRupee } from "@/lib/format-rupee";
import { taxOn } from "@/lib/restaurant-bill";
import { WaiterModifierSheet } from "@/components/waiter/WaiterModifierSheet";
import { WaiterTicket } from "@/components/waiter/WaiterTicket";
import type { MenuItem } from "@/lib/demo-menu";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

export type WaiterItem = MenuItem;

type CartLine = {
  key: string;
  itemId: string;
  name: string;
  qty: number;
  price: number;
  modifiers: string[];
};

function lineKey(itemId: string, modifiers: string[]) {
  return `${itemId}::${[...modifiers].sort().join(",")}`;
}

function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}

function dietClass(diet: WaiterItem["diet"]) {
  if (diet === "nonveg") return "bg-[#d1434b]";
  if (diet === "egg") return "bg-[#d09212]";
  return "bg-[#1f9d63]";
}

export function WaiterOrderPad({
  slug,
  table,
  items,
  categories,
  gstPercent,
  disabled,
  onSent,
}: {
  slug: string;
  table: string;
  items: WaiterItem[];
  categories: string[];
  gstPercent: number;
  disabled: boolean;
  onSent: (orderId: string) => void;
}) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState<CartLine[]>([]);
  const [picking, setPicking] = useState<WaiterItem | null>(null);
  const [guestName, setGuestName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!needle) return true;
      return `${item.name} ${item.detail || ""} ${item.category}`.toLowerCase().includes(needle);
    });
  }, [items, category, query]);
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const tax = taxOn(subtotal, gstPercent);
  const total = subtotal + tax;
  const count = lines.reduce((sum, line) => sum + line.qty, 0);

  function addItem(item: WaiterItem, modifiers: string[]) {
    const chosen = (item.modifiers || []).filter((modifier) => modifiers.includes(modifier.id));
    const extra = chosen.reduce((sum, modifier) => sum + modifier.price, 0);
    const key = lineKey(item.id, chosen.map((modifier) => modifier.id));
    const name = chosen.length > 0 ? `${item.name} (${chosen.map((modifier) => modifier.name).join(", ")})` : item.name;
    setLines((current) => {
      const found = current.find((line) => line.key === key);
      if (found) return current.map((line) => (line.key === key ? { ...line, qty: Math.min(20, line.qty + 1) } : line));
      return [...current, { key, itemId: item.id, name, qty: 1, price: item.price + extra, modifiers: chosen.map((modifier) => modifier.id) }];
    });
    setPicking(null);
  }

  function setQty(key: string, next: number) {
    setLines((current) => current.flatMap((row) => (row.key === key ? (next <= 0 ? [] : [{ ...row, qty: next }]) : [row])));
  }

  function plainQty(itemId: string) {
    return lines.find((line) => line.key === lineKey(itemId, []))?.qty || 0;
  }

  function bumpPlain(item: WaiterItem, delta: number) {
    const key = lineKey(item.id, []);
    const current = plainQty(item.id);
    if (current === 0 && delta > 0) addItem(item, []);
    else setQty(key, current + delta);
  }

  async function sendOrder() {
    if (busy || disabled || lines.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/waiter/orders", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({
          slug,
          table,
          name: guestName,
          phone,
          note,
          lines: lines.map((line) => ({ id: line.itemId, qty: line.qty, modifiers: line.modifiers })),
        }),
      });
      const data = await safeReadJson<{ order?: { id: string } }>(response);
      if (!response.ok || !data?.ok || !data.order) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't send this order."));
        setTicketOpen(true);
        return;
      }
      setLines([]);
      setGuestName("");
      setPhone("");
      setNote("");
      setQuery("");
      setCategory("all");
      setTicketOpen(false);
      onSent(data.order.id);
    } catch (err) {
      setError(friendlyFetchError(err));
      setTicketOpen(true);
    } finally {
      setBusy(false);
    }
  }

  const ticketProps = {
    lines,
    count,
    subtotal,
    tax,
    total,
    gstPercent,
    guestName,
    phone,
    note,
    error,
    busy,
    disabled,
    onGuestName: setGuestName,
    onPhone: setPhone,
    onNote: setNote,
    onQty: setQty,
    onSend: () => void sendOrder(),
  };

  return (
    <>
      <div className="grid min-w-0 gap-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:grid-cols-[minmax(0,1fr)_340px] lg:pb-0">
        <section className="min-w-0 rounded-[24px] border border-[#eceef5] bg-white shadow-[0_10px_30px_rgba(31,36,48,0.04)]">
          <div className="sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-20 rounded-t-[24px] border-b border-[#eceef5] bg-white px-3 pt-3 pb-3 shadow-[0_8px_16px_rgba(31,36,48,0.04)] lg:static lg:px-5 lg:pt-5 lg:shadow-none">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search dish"
              className="h-12 w-full rounded-2xl border border-[#eceef5] bg-[#f8f9fc] px-3 text-base outline-none focus:border-[#7c5cfc]"
            />
            <div className="mt-2 flex max-w-full gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none]">
              <CategoryChip label="All" active={category === "all"} onClick={() => setCategory("all")} />
              {categories.map((name) => (
                <CategoryChip key={name} label={name} active={category === name} onClick={() => setCategory(name)} />
              ))}
            </div>
          </div>
          <div className="grid min-w-0 gap-3 p-3 sm:grid-cols-2 lg:p-5">
            {visible.length === 0 ? <p className="px-1 py-6 text-sm text-[#8b93a7]">No dish matches this search.</p> : null}
            {visible.map((item) => {
              const qty = plainQty(item.id);
              const hasMods = (item.modifiers || []).length > 0;
              const added = lines.filter((line) => line.itemId === item.id).reduce((sum, line) => sum + line.qty, 0);
              return (
                <article key={item.id} className={`flex min-w-0 gap-3 rounded-[20px] border border-[#eceef5] p-3 ${item.soldOut ? "bg-[#f8f9fc] opacity-70" : "bg-white"}`}>
                  <Image src={item.image} alt={item.name} width={72} height={72} unoptimized={item.image.startsWith("/api/")} className="h-[72px] w-[72px] shrink-0 rounded-2xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate font-semibold text-[#1f2430]">{item.name}</p>
                      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-sm ${dietClass(item.diet)}`} title={item.diet} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#8b93a7]">{item.detail || item.category}</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#7c5cfc]">{formatRupee(item.price)}</p>
                      {item.soldOut ? (
                        <span className="text-xs font-semibold text-[#8b93a7]">Sold out</span>
                      ) : !hasMods && qty > 0 ? (
                        <div className="flex items-center gap-2">
                          <button type="button" disabled={disabled} onClick={() => bumpPlain(item, -1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#eceef5] text-lg font-semibold disabled:opacity-50">
                            −
                          </button>
                          <span className="w-5 text-center text-sm font-semibold">{qty}</span>
                          <button type="button" disabled={disabled} onClick={() => bumpPlain(item, 1)} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#7c5cfc] text-lg font-semibold text-white disabled:opacity-50">
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => (hasMods ? setPicking(item) : addItem(item, []))}
                          className="h-11 shrink-0 rounded-full bg-[#7c5cfc] px-4 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          {added > 0 ? `Add · ${added}` : "Add"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <aside className="hidden min-w-0 rounded-[28px] border border-[#eceef5] bg-white p-4 shadow-[0_10px_30px_rgba(31,36,48,0.04)] lg:sticky lg:top-24 lg:block lg:self-start md:p-5">
          <WaiterTicket {...ticketProps} />
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#eceef5] bg-white/95 px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setTicketOpen(true)}
          className="flex h-12 w-full items-center justify-between rounded-full bg-[#7c5cfc] px-5 text-sm font-semibold text-white"
        >
          <span>{count} {count === 1 ? "item" : "items"}</span>
          <span>{count === 0 ? "Open ticket" : `Review · ${formatRupee(total)}`}</span>
        </button>
      </div>

      {ticketOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close ticket" className="absolute inset-0 bg-[#1f2430]/45" onClick={() => setTicketOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 overflow-hidden rounded-t-[28px] bg-white shadow-[0_-18px_50px_rgba(31,36,48,0.18)]">
            <WaiterTicket {...ticketProps} sheet onClose={() => setTicketOpen(false)} />
          </div>
        </div>
      ) : null}

      {picking ? <WaiterModifierSheet item={picking} onClose={() => setPicking(null)} onAdd={(modifiers) => addItem(picking, modifiers)} /> : null}
    </>
  );
}

function CategoryChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${active ? "bg-[#7c5cfc] text-white" : "border border-[#eceef5] bg-[#f8f9fc] text-[#5d6578]"}`}
    >
      {label}
    </button>
  );
}
