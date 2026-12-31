"use client";

import { useState } from "react";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerMenuPanelParts";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export function HotelOwnerMenuCategory({
  slug,
  categories,
  itemCounts,
  onCategories,
  onNotice,
  onError,
}: {
  slug: string;
  categories: string[];
  itemCounts: Record<string, number>;
  onCategories: (categories: string[]) => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(method: "POST" | "DELETE", category: string) {
    if (busy) return;
    setBusy(true);
    onError("");
    onNotice("");
    try {
      const response = await fetch("/api/hotel-owner/menu-category", {
        method,
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, name: category }),
      });
      const data = await safeReadJson<{ categories?: string[] }>(response);
      if (!response.ok || !data?.ok || !data.categories) {
        onError(responseError(response, data, "Couldn't update categories right now. Please try again."));
        return;
      }
      onCategories(data.categories);
      onNotice(method === "POST" ? `Added category ${category.trim()}.` : `Removed category ${category}.`);
      if (method === "POST") setName("");
    } catch (err) {
      onError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ho-card p-5">
      <h3 className="text-base font-semibold">Categories</h3>
      <p className="mt-1 text-sm text-[#8b93a7]">New categories appear on the guest room menu.</p>
      <form
        className="mt-3 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send("POST", name);
        }}
      >
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={30}
          placeholder="New category"
          aria-label="New category"
          className="h-11 min-w-[180px] flex-1 rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
        />
        <button type="submit" disabled={busy} className="ho-btn">
          {busy ? "Saving…" : "Add category"}
        </button>
      </form>
      <ul className="mt-3 flex flex-wrap gap-2">
        {categories.map((category) => {
          const count = itemCounts[category] || 0;
          return (
            <li key={category} className="flex items-center gap-2 rounded-full border border-[#eceef5] px-3 py-1 text-xs font-semibold text-[#5d6578]">
              <span>
                {category} · {count}
              </span>
              {count === 0 ? (
                <button type="button" disabled={busy} onClick={() => void send("DELETE", category)} className="text-[#b42318]">
                  Remove
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
