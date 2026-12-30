"use client";

import { useEffect, useRef, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { playOrderChime, unlockOrderChime } from "@/lib/order-chime";

function ringHotelNotify() {
  playOrderChime();
  window.setTimeout(() => playOrderChime(), 240);
}

export function useHotelNotify(keys: string[], ready: boolean) {
  const seenRef = useRef<Set<string> | null>(null);
  const stamp = keys.slice().sort().join("|");

  useEffect(() => {
    const unlock = () => unlockOrderChime();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const next = stamp ? stamp.split("|") : [];
    if (!seenRef.current) {
      seenRef.current = new Set(next);
      return;
    }
    const fresh = next.filter((key) => !seenRef.current!.has(key));
    for (const key of next) seenRef.current.add(key);
    if (fresh.length > 0) ringHotelNotify();
  }, [ready, stamp]);
}

export function useHotelCountNotify(count: number, ready: boolean) {
  const previous = useRef<number | null>(null);

  useEffect(() => {
    const unlock = () => unlockOrderChime();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (previous.current === null) {
      previous.current = count;
      return;
    }
    if (count > previous.current) ringHotelNotify();
    previous.current = count;
  }, [count, ready]);
}

export function useHotelRequestNotify(slug: string, ready: boolean) {
  const [ids, setIds] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!ready) return;
    return startClientPoll(async () => {
      const res = await fetch(`/api/hotel/room-requests?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        requests?: { id?: string; status?: string }[];
      } | null;
      if (!res.ok || !data?.ok) return;
      setIds((data.requests || []).filter((row) => row.status === "open" && row.id).map((row) => row.id!));
      setLoaded(true);
    }, 8000);
  }, [ready, slug]);

  useHotelNotify(
    ids.map((id) => `req:${id}`),
    ready && loaded,
  );
}
