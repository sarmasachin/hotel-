"use client";

import { useEffect } from "react";
import { encodeGuestMode, guestModeCookie } from "@/lib/guest-mode";

export function GuestModeRemember({
  slug,
  table,
  takeaway,
  delivery,
}: {
  slug: string;
  table: string | null;
  takeaway?: boolean;
  delivery?: boolean;
}) {
  useEffect(() => {
    const value = encodeGuestMode({ table, takeaway, delivery });
    if (!value) return;
    document.cookie = `${guestModeCookie(slug)}=${encodeURIComponent(value)}; path=/; SameSite=Lax`;
  }, [slug, table, takeaway, delivery]);
  return null;
}
